import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
const require = createRequire(import.meta.url);
const { openDatabase } = require("./database.cjs");

it("connects customer profiles, order payments, approval and production state in the local database", async () => {
  const directory = mkdtempSync(join(tmpdir(), "printflow-workspace-"));
  let database = await openDatabase(directory);
  try {
    const customerId = database.workspace.saveCustomer({ name: "Test School", phone: "0110000000", email: "test@example.com", address: "", notes: "" });
    const request = { customer: "Test School", customerId, service: "ID cards", quantity: 15, total: 150000, dueDate: "2026-12-30", priority: "Urgent", notes: "Double sided" };
    const id = database.workspace.saveOrder(request);
    expect(database.workspace.read().orders[0]).toMatchObject({ id, customerId, total: 1500, status: "Draft" });
    expect(() => database.workspace.orderAction({ id, action: "queue" })).toThrow("Review");
    const paymentId = randomUUID();
    database.workspace.recordPayment({ id, amount: 50000, paymentId });
    database.workspace.recordPayment({ id, amount: 50000, paymentId });
    expect(() => database.workspace.recordPayment({ id, amount: 150000, paymentId:randomUUID() })).toThrow("outstanding");
    expect(() => database.workspace.orderAction({ id, action: "cancel" })).toThrow("refund");
    expect(() => database.workspace.saveOrder({ ...request, id, total: 100 })).toThrow("below");
    database.workspace.orderAction({ id, action: "review" });
    database.workspace.orderAction({ id, action: "queue" });
    expect(() => database.workspace.orderAction({ id, action: "queue" })).toThrow();
    const job = database.workspace.read().jobs[0];
    expect(job).toMatchObject({ orderId: id, status: "queued", quantity: 15 });
    expect(() => database.workspace.jobAction({ id: job.id, status: "completed", notes: "" })).toThrow("transition");
    database.workspace.jobAction({ id: job.id, status: "printing", notes: "Printing" });
    expect(database.read().orders[0].status).toBe("Printing");
    database.workspace.jobAction({ id: job.id, status: "failed", notes: "Paper issue" });
    database.workspace.jobAction({ id: job.id, status: "queued", notes: "Retry" });
    database.workspace.jobAction({ id: job.id, status: "printing", notes: "" });
    database.workspace.jobAction({ id: job.id, status: "completed", notes: "Ready" });
    database.workspace.recordPayment({ id, amount: 100000, paymentId:randomUUID() });
    expect(database.read().orders[0].status).toBe("Completed");
    expect(database.read().payments.reduce((sum: number, payment: { amount: number }) => sum + payment.amount, 0)).toBe(1500);
    database.close();
    database = await openDatabase(directory);
    expect(database.workspace.read().orders[0]).toMatchObject({ id, paid: 1500, status: "Completed" });
    expect(database.workspace.read().jobs[0]).toMatchObject({ status: "completed", notes: "Ready" });
    expect(database.workspace.read().customers[0].id).toBe(customerId);
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

it("migrates version 2 POS records into the workspace without rewriting receipts", async () => {
  const directory = mkdtempSync(join(tmpdir(), "printflow-workspace-migration-"));
  const file = join(directory, "printflow.sqlite");
  let database = await openDatabase(directory);
  try {
    const productId=database.pos.saveProduct({ sku:"SERVICE",name:"Print service",category:"Printing",price:500,cost:200,tracked:false,stock:0,reorder:0,active:true });
    const sale=database.pos.checkout({ id:randomUUID(),customer:"Existing POS customer",method:"Cash",lines:[{productId,quantity:2,price:500}],discount:0,tendered:1000 });
    database.close();
    const SQL=await require("sql.js")();
    const sqlite=new SQL.Database(readFileSync(file));
    sqlite.run("DROP TABLE job_details; DROP TABLE order_details; DROP TABLE customers; PRAGMA user_version=2;");
    writeFileSync(file,sqlite.export()); sqlite.close();
    database=await openDatabase(directory);
    expect(database.pos.read().sales[0]).toEqual(sale);
    expect(database.workspace.read().orders[0]).toMatchObject({ id:sale.receipt, customer:"Existing POS customer", paid:10, pos:true, status:"Completed" });
    expect(database.workspace.read().customers).toEqual([]);
    expect(() => database.workspace.orderAction({id:sale.receipt,action:"cancel"})).toThrow("Point of Sale");
  } finally {
    database.close();
    rmSync(directory,{recursive:true,force:true});
  }
});
