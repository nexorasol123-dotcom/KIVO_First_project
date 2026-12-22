const { randomUUID } = require("node:crypto");

const schema = `
  CREATE TABLE customers (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL,
    email TEXT NOT NULL, address TEXT NOT NULL, notes TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE order_details (
    order_id TEXT PRIMARY KEY REFERENCES orders(id),
    customer_id TEXT REFERENCES customers(id), due_date TEXT NOT NULL,
    priority TEXT NOT NULL CHECK(priority IN ('Normal','Urgent')),
    notes TEXT NOT NULL
  );
  CREATE TABLE job_details (
    job_id TEXT PRIMARY KEY REFERENCES print_jobs(id),
    updated_at TEXT NOT NULL, notes TEXT NOT NULL
  );
  CREATE INDEX order_details_customer ON order_details(customer_id);
`;

function rows(sql, query, params = []) {
  const statement = sql.prepare(query, params);
  try {
    const result = [];
    while (statement.step()) result.push(statement.getAsObject());
    return result;
  } finally {
    statement.free();
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function field(value, name, length, required = false) {
  assert(typeof value === "string" && value.trim().length <= length && (!required || value.trim()), `Invalid ${name}.`);
  return value.trim();
}
function amount(value) {
  assert(Number.isSafeInteger(value) && value >= 0 && value <= 1000000000000, "Invalid amount.");
  return value;
}
function findOrder(sql, id) {
  const order = rows(sql, "SELECT * FROM orders WHERE id = ?", [field(id, "order ID", 150, true)])[0];
  assert(order, "Order no longer exists.");
  assert(!/^POS-\d+$/.test(order.id) || order.service !== "POS sale", "POS sales are managed in Point of Sale.");
  return order;
}
function paidCents(sql, id) {
  return Math.round(rows(sql, "SELECT COALESCE(SUM(amount_lkr),0) AS paid FROM payments WHERE order_id = ?", [id])[0].paid * 100);
}
function date(value) {
  const result = field(value, "due date", 10);
  assert(!result || (/^\d{4}-\d{2}-\d{2}$/.test(result) && Number.isFinite(Date.parse(result)) && new Date(result).toISOString().slice(0, 10) === result), "Invalid due date.");
  return result;
}
function upsertDetails(sql, id, customerId, due, priority, notes) {
  sql.run(`INSERT INTO order_details VALUES (?,?,?,?,?)
    ON CONFLICT(order_id) DO UPDATE SET customer_id=excluded.customer_id, due_date=excluded.due_date, priority=excluded.priority, notes=excluded.notes`,
    [id, customerId, due, priority, notes]);
}
function createWorkspace(getSqlite, mutate) {
  return {
    read() {
      const sql = getSqlite();
      return {
        customers: rows(sql, "SELECT id,name,phone,email,address,notes,created_at AS createdAt FROM customers ORDER BY name COLLATE NOCASE"),
        orders: rows(sql, `SELECT o.id, o.customer_name AS customer, o.service,o.quantity,o.total_lkr AS total,o.status,o.created_at AS createdAt,
          d.customer_id AS customerId, COALESCE(d.due_date,'') AS dueDate, COALESCE(d.priority,'Normal') AS priority,
          COALESCE(d.notes,'') AS notes, COALESCE((SELECT SUM(amount_lkr) FROM payments WHERE order_id=o.id),0) AS paid,
          CASE WHEN o.service='POS sale' AND o.id LIKE 'POS-%' THEN 1 ELSE 0 END AS pos
          FROM orders o LEFT JOIN order_details d ON d.order_id=o.id ORDER BY o.created_at DESC`).map(order => ({ ...order, pos: Boolean(order.pos) })),
        jobs: rows(sql, `SELECT j.id,j.order_id AS orderId,j.status,o.customer_name AS customer,o.service,o.quantity,
          COALESCE(jd.updated_at,o.created_at) AS updatedAt,COALESCE(jd.notes,'') AS notes,
          COALESCE(d.due_date,'') AS dueDate,COALESCE(d.priority,'Normal') AS priority
          FROM print_jobs j JOIN orders o ON o.id=j.order_id LEFT JOIN order_details d ON d.order_id=o.id
          LEFT JOIN job_details jd ON jd.job_id=j.id ORDER BY updatedAt DESC`),
      };
    },
    saveCustomer(request) {
      assert(request && typeof request === "object", "Invalid customer.");
      const name = field(request.name, "name", 120, true);
      const phone = field(request.phone, "phone", 40);
      const email = field(request.email, "email", 160);
      assert(!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Enter a valid email.");
      const address = field(request.address, "address", 500);
      const notes = field(request.notes, "notes", 1000);
      return mutate(sql => {
        if (request.id != null) {
          const id = field(request.id, "customer ID", 36, true);
          assert(rows(sql, "SELECT id FROM customers WHERE id=?", [id]).length, "Customer no longer exists.");
          sql.run("UPDATE customers SET name=?,phone=?,email=?,address=?,notes=? WHERE id=?", [name, phone, email, address, notes, id]);
          return id;
        }
        const id = randomUUID();
        sql.run("INSERT INTO customers VALUES (?,?,?,?,?,?,?)", [id, name, phone, email, address, notes, new Date().toISOString()]);
        return id;
      });
    },
    saveOrder(request) {
      assert(request && typeof request === "object", "Invalid order.");
      const customer = field(request.customer, "customer", 120, true);
      const service = field(request.service, "service", 160, true);
      const quantity = request.quantity;
      assert(Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= 1000000, "Enter a valid quantity.");
      const total = amount(request.total);
      const due = date(request.dueDate);
      const priority = request.priority;
      assert(["Normal","Urgent"].includes(priority), "Invalid priority.");
      const notes = field(request.notes, "notes", 2000);
      const customerId = request.customerId == null || request.customerId === "" ? null : field(request.customerId, "customer ID", 36, true);
      return mutate(sql => {
        let name = customer;
        if (customerId) {
          const profile = rows(sql, "SELECT name FROM customers WHERE id=?", [customerId])[0];
          assert(profile, "Customer no longer exists.");
          name = profile.name;
        }
        if (request.id) {
          const order = findOrder(sql, request.id);
          assert(["Draft","Awaiting Operator Approval"].includes(order.status), "Only draft and awaiting-approval orders can be edited.");
          assert(total >= paidCents(sql, order.id), "Order total cannot be below recorded payments.");
          sql.run("UPDATE orders SET customer_name=?,service=?,quantity=?,total_lkr=? WHERE id=?", [name, service, quantity, total / 100, order.id]);
          upsertDetails(sql, order.id, customerId, due, priority, notes);
          return order.id;
        }
        const id = "ORD-" + randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
        sql.run("INSERT INTO orders VALUES (?,?,?,?,?,?,?)", [id, name, service, quantity, total / 100, "Draft", new Date().toISOString()]);
        upsertDetails(sql, id, customerId, due, priority, notes);
        return id;
      });
    },
    orderAction(request) {
      assert(request && ["review","queue","cancel"].includes(request.action), "Invalid order action.");
      return mutate(sql => {
        const order = findOrder(sql, request.id);
        const jobs = rows(sql, "SELECT * FROM print_jobs WHERE order_id=?", [order.id]);
        if (request.action === "review") {
          assert(order.status === "Draft", "Only drafts can be submitted for review.");
          sql.run("UPDATE orders SET status='Awaiting Operator Approval' WHERE id=?", [order.id]);
        } else if (request.action === "queue") {
          assert(["Awaiting Operator Approval","Queued"].includes(order.status), "Review the order before approving it.");
          assert(jobs.length === 0, "This order already has print jobs. Open Print Queue.");
          const id = randomUUID();
          sql.run("INSERT INTO print_jobs VALUES (?,?,'queued')", [id, order.id]);
          sql.run("INSERT INTO job_details VALUES (?,?,?)", [id, new Date().toISOString(), ""]);
          sql.run("UPDATE orders SET status='Queued' WHERE id=?", [order.id]);
        } else {
          assert(["Draft","Awaiting Operator Approval","Queued"].includes(order.status), "This order cannot be cancelled in its current state.");
          assert(paidCents(sql, order.id) === 0, "An order with recorded payments requires a refund before cancellation.");
          assert(jobs.every(job => ["queued","failed"].includes(job.status)), "A production job is already in progress.");
          sql.run("UPDATE print_jobs SET status='failed' WHERE order_id=?", [order.id]);
          for (const job of jobs) {
            sql.run("INSERT OR REPLACE INTO job_details VALUES (?,?,?)", [job.id, new Date().toISOString(), "Order cancelled"]);
          }
          sql.run("UPDATE orders SET status='Cancelled' WHERE id=?", [order.id]);
        }
      });
    },
    recordPayment(request) {
      assert(request && typeof request === "object", "Invalid payment.");
      const value = amount(request.amount);
      assert(value > 0, "Enter a positive payment.");
      const paymentId = field(request.paymentId, "payment ID", 36, true);
      assert(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(paymentId), "Invalid payment ID.");
      return mutate(sql => {
        const order = findOrder(sql, request.id);
        const previous = rows(sql, "SELECT order_id,amount_lkr FROM payments WHERE id=?", [paymentId])[0];
        if (previous) {
          assert(previous.order_id === order.id && Math.round(previous.amount_lkr * 100) === value, "Payment ID already used.");
          return;
        }
        assert(order.status !== "Cancelled", "Cancelled orders cannot receive payments.");
        assert(value <= Math.round(order.total_lkr * 100) - paidCents(sql, order.id), "Payment exceeds the outstanding balance.");
        sql.run("INSERT INTO payments VALUES (?,?,?,?)", [paymentId, order.id, value / 100, new Date().toISOString()]);
      });
    },
    jobAction(request) {
      assert(request && ["printing","completed","failed","queued"].includes(request.status), "Invalid job status.");
      const id = field(request.id, "job ID", 150, true);
      const notes = field(request.notes, "job notes", 1000);
      return mutate(sql => {
        const job = rows(sql, "SELECT * FROM print_jobs WHERE id=?", [id])[0];
        assert(job, "Print job no longer exists.");
        const order = findOrder(sql, job.order_id);
        assert(order.status !== "Cancelled" && order.status !== "Completed", "This order is closed.");
        const allowed = { queued: ["printing","failed"], printing: ["completed","failed"], submitted: ["printing","completed","failed"], failed: ["queued"], completed: [] };
        assert(allowed[job.status].includes(request.status), "Invalid job transition.");
        sql.run("UPDATE print_jobs SET status=? WHERE id=?", [request.status, id]);
        sql.run("INSERT OR REPLACE INTO job_details VALUES (?,?,?)", [id, new Date().toISOString(), notes]);
        const statuses = rows(sql, "SELECT status FROM print_jobs WHERE order_id=?", [job.order_id]).map(j => j.status);
        const next = statuses.every(status => status === "completed") ? "Completed" :
          statuses.some(status => ["printing","submitted"].includes(status)) ? "Printing" : "Queued";
        sql.run("UPDATE orders SET status=? WHERE id=?", [next, order.id]);
      });
    },
  };
}
module.exports = { workspaceSchema: schema, createWorkspace };
