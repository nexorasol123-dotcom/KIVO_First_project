import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
const require = createRequire(import.meta.url);
const { openDatabase } = require("./database.cjs");

it("records a POS sale, decrements stock once, preserves price history, and updates dashboard revenue", async () => {
  const directory = mkdtempSync(join(tmpdir(), "printflow-pos-"));
  let database = await openDatabase(directory);
  try {
    const item = {
      sku: "PAPER-01", name: "Paper pack", category: "Stationery",
      price: 12550, cost: 7000, tracked: true, stock: 5, reorder: 2, active: true,
    };
    const productId = database.pos.saveProduct(item);
    const serviceId = database.pos.saveProduct({
      ...item, sku: "PRINT-01", name: "Print service", price: 500, cost: 200, tracked: false,
    });
    expect(() => database.pos.saveProduct({ ...item, sku: "paper-01" })).toThrow("SKU already exists");
    database.pos.adjustStock({ productId, delta: 2, reason: "Delivery" });
    const sale = {
      id: randomUUID(), customer: "Walk-in customer", method: "Cash",
      lines: [{ productId, quantity: 3, price: 12550 }, { productId: serviceId, quantity: 2, price: 500 }],
      discount: 650, tendered: 40000,
    };
    expect(() => database.pos.checkout({
      ...sale, id: randomUUID(), lines: [{ productId, quantity: 8, price: 12550 }],
    })).toThrow("Insufficient stock");
    expect(() => database.pos.checkout({ ...sale, id: randomUUID(), tendered: 100 })).toThrow("Payment amount");
    expect(database.pos.read().sales).toHaveLength(0);
    const result = database.pos.checkout(sale);
    expect(result).toMatchObject({ receipt: "POS-000001", subtotal: 38650, total: 38000, changeDue: 2000 });
    expect(database.pos.checkout(sale)).toEqual(result);
    expect(database.pos.read().products.find((p: { id: string }) => p.id === productId).stock).toBe(4);
    expect(database.read().payments).toEqual([expect.objectContaining({ amount: 380, orderId: result.receipt })]);
    expect(database.read().orders).toEqual([expect.objectContaining({ status: "Completed", quantity: 5 })]);
    expect(database.read().jobs).toEqual([]);
    database.pos.saveProduct({ ...item, id: productId, price: 14000 });
    expect(() => database.pos.checkout({ ...sale, id: randomUUID() })).toThrow("price changed");
    expect(() => database.pos.adjustStock({ productId, delta: -5, reason: "Damaged" })).toThrow("resulting stock");
    database.close();
    database = await openDatabase(directory);
    expect(database.pos.read().sales[0]).toEqual(result);
    expect(database.pos.read().movements.map((m: { delta: number }) => m.delta)).toEqual([-3, 2, 5]);
    expect(database.pos.read().products.find((p: { id: string }) => p.id === productId)).toMatchObject({ price: 14000, stock: 4 });
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

it("migrates a version 1 database while keeping existing orders, and rolls back an unpersisted mutation", async () => {
  const directory = mkdtempSync(join(tmpdir(), "printflow-pos-migration-"));
  const file = join(directory, "printflow.sqlite");
  const initial = await openDatabase(directory);
  initial.close();
  const SQL = await require("sql.js")();
  const sqlite = new SQL.Database(readFileSync(file));
  sqlite.run(`DROP TABLE pos_stock_movements;
    DROP TABLE pos_sale_lines;
    DROP TABLE pos_sales;
    DROP TABLE pos_products;
    DROP TABLE job_details;
    DROP TABLE order_details;
    DROP TABLE customers;
    PRAGMA user_version = 1;
    INSERT INTO orders VALUES ('OLD-1','Existing customer','Labels',12,1500,'Completed','2026-12-13T00:00:00.000Z');`);
  writeFileSync(file, sqlite.export());
  sqlite.close();
  let database = await openDatabase(directory);
  try {
    expect(database.read().orders[0]).toMatchObject({ id: "OLD-1", total: 1500 });
    expect(database.pos.read()).toEqual({ products: [], movements: [], sales: [] });
    const product = { sku: "NEW-1", name: "New service", category: "Printing", price: 100, cost: 50, tracked: false, stock: 0, reorder: 0, active: true };
    mkdirSync(file + ".tmp");
    expect(() => database.pos.saveProduct(product)).toThrow();
    expect(database.pos.read().products).toEqual([]);
    rmSync(file + ".tmp", { recursive: true });
    database.pos.saveProduct(product);
    database.close();
    database = await openDatabase(directory);
    expect(database.read().orders).toHaveLength(1);
    expect(database.pos.read().products).toHaveLength(1);
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
