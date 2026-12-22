const initSqlJs = require("sql.js");
const { drizzle } = require("drizzle-orm/sql-js");
const { sqliteTable, text, integer, real } = require("drizzle-orm/sqlite-core");
const fs = require("node:fs");
const path = require("node:path");
const { schema, createPos } = require("./pos.cjs");
const { workspaceSchema, createWorkspace } = require("./workspace.cjs");
const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  customer: text("customer_name").notNull(),
  service: text("service").notNull(),
  quantity: integer("quantity").notNull(),
  total: real("total_lkr").notNull(),
  status: text("status").notNull(),
  createdAt: text("created_at").notNull(),
});
const payments = sqliteTable("payments", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  amount: real("amount_lkr").notNull(),
  paidAt: text("paid_at").notNull(),
});
const jobs = sqliteTable("print_jobs", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  status: text("status").notNull(),
});
const inquiries = sqliteTable("inquiries", {
  id: text("id").primaryKey(),
  customer: text("customer_name").notNull(),
  message: text("message").notNull(),
  createdAt: text("created_at").notNull(),
});
async function openDatabase(directory) {
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(directory, "printflow.sqlite");
  const SQL = await initSqlJs({
    locateFile: (name) => require.resolve(`sql.js/dist/${name}`),
  });
  let sqlite = fs.existsSync(file)
    ? new SQL.Database(fs.readFileSync(file))
    : new SQL.Database();
  sqlite.run("PRAGMA foreign_keys = ON");
  const version = sqlite.exec("PRAGMA user_version")[0].values[0][0];
  if (version > 3)
    throw new Error("Database created by a newer PrintFlow version");
  if (version === 0) {
    sqlite.run(`BEGIN;
      CREATE TABLE orders (id TEXT PRIMARY KEY, customer_name TEXT NOT NULL, service TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0), total_lkr REAL NOT NULL CHECK(total_lkr >= 0), status TEXT NOT NULL CHECK(status IN ('Draft','Awaiting Operator Approval','Queued','Printing','Completed','Cancelled')), created_at TEXT NOT NULL);
      CREATE TABLE payments (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), amount_lkr REAL NOT NULL CHECK(amount_lkr >= 0), paid_at TEXT NOT NULL);
      CREATE TABLE print_jobs (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), status TEXT NOT NULL CHECK(status IN ('queued','printing','submitted','completed','failed')));
      CREATE TABLE inquiries (id TEXT PRIMARY KEY, customer_name TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE INDEX orders_created_at ON orders(created_at);
      CREATE INDEX payments_paid_at ON payments(paid_at);
      PRAGMA user_version = 1;
      COMMIT;`);
  }
  function persist() {
    const temporary = `${file}.tmp`;
    fs.writeFileSync(temporary, sqlite.export());
    fs.renameSync(temporary, file);
  }
  if (version < 2) {
    sqlite.run(`BEGIN; ${schema} PRAGMA user_version = 2; COMMIT;`);
    persist();
  }
  if (version < 3) {
    sqlite.run(`BEGIN; ${workspaceSchema} PRAGMA user_version = 3; COMMIT;`);
    persist();
  }
  sqlite.run("PRAGMA foreign_keys = ON");
  let db = drizzle(sqlite);
  function mutate(operation) {
    const previous = sqlite.export();
    sqlite.run("PRAGMA foreign_keys = ON");
    sqlite.run("BEGIN");
    try {
      const result = operation(sqlite);
      sqlite.run("COMMIT");
      persist();
      sqlite.run("PRAGMA foreign_keys = ON");
      return result;
    } catch (error) {
      sqlite.close();
      sqlite = new SQL.Database(previous);
      sqlite.run("PRAGMA foreign_keys = ON");
      db = drizzle(sqlite);
      throw error;
    }
  }
  return {
    pos: createPos(() => sqlite, mutate),
    workspace: createWorkspace(() => sqlite, mutate),
    read: () => ({
      orders: db.select().from(orders).all(),
      payments: db.select().from(payments).all(),
      jobs: db.select().from(jobs).all(),
      inquiries: db.select().from(inquiries).all(),
    }),
    close: () => sqlite.close(),
  };
}
module.exports = { openDatabase };
