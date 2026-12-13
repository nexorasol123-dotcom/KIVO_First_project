import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
const require = createRequire(import.meta.url);
const { openDatabase } = require("./database.cjs");
it("creates a real empty SQLite database and reopens it", async () => {
  const directory = mkdtempSync(join(tmpdir(), "printflow-test-"));
  try {
    const database = await openDatabase(directory);
    expect(database.read()).toEqual({
      orders: [],
      payments: [],
      jobs: [],
      inquiries: [],
    });
    database.close();
    expect(
      readFileSync(join(directory, "printflow.sqlite"))
        .subarray(0, 15)
        .toString(),
    ).toBe("SQLite format 3");
    const reopened = await openDatabase(directory);
    expect(reopened.read().orders).toEqual([]);
    reopened.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
it("reads persisted business records through the renderer contract and enforces constraints", async () => {
  const directory = mkdtempSync(join(tmpdir(), "printflow-records-"));
  try {
    const initial = await openDatabase(directory);
    initial.close();
    const SQL = await require("sql.js")();
    const file = join(directory, "printflow.sqlite");
    const sqlite = new SQL.Database(readFileSync(file));
    sqlite.run("PRAGMA foreign_keys = ON");
    sqlite.run(
      "INSERT INTO orders VALUES ('ORD-1','Test Shop','Numbering',100,5000,'Awaiting Operator Approval','2026-12-13T05:00:00.000Z')",
    );
    sqlite.run(
      "INSERT INTO payments VALUES ('PAY-1','ORD-1',2500,'2026-12-13T06:00:00.000Z')",
    );
    expect(() =>
      sqlite.run(
        "INSERT INTO payments VALUES ('BAD','MISSING',50,'2026-12-13')",
      ),
    ).toThrow();
    expect(() =>
      sqlite.run(
        "INSERT INTO orders VALUES ('BAD','X','X',0,1,'Draft','2026-12-13')",
      ),
    ).toThrow();
    writeFileSync(file, sqlite.export());
    sqlite.close();
    const database = await openDatabase(directory);
    const snapshot = database.read();
    expect(snapshot.orders[0]).toMatchObject({
      id: "ORD-1",
      customer: "Test Shop",
      total: 5000,
      quantity: 100,
      status: "Awaiting Operator Approval",
    });
    expect(snapshot.payments[0]).toMatchObject({
      orderId: "ORD-1",
      amount: 2500,
    });
    database.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
