const { randomUUID } = require("node:crypto");

const schema = `
  CREATE TABLE pos_products (
    id TEXT PRIMARY KEY, sku TEXT NOT NULL COLLATE NOCASE UNIQUE,
    name TEXT NOT NULL, category TEXT NOT NULL,
    price INTEGER NOT NULL CHECK(price >= 0), cost INTEGER NOT NULL CHECK(cost >= 0),
    tracked INTEGER NOT NULL CHECK(tracked IN (0,1)),
    stock INTEGER NOT NULL CHECK(stock >= 0), reorder INTEGER NOT NULL CHECK(reorder >= 0),
    active INTEGER NOT NULL CHECK(active IN (0,1))
  );
  CREATE TABLE pos_sales (
    number INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE,
    customer TEXT NOT NULL, created_at TEXT NOT NULL,
    subtotal INTEGER NOT NULL, discount INTEGER NOT NULL, total INTEGER NOT NULL,
    method TEXT NOT NULL CHECK(method IN ('Cash','Card','Bank transfer')),
    tendered INTEGER NOT NULL, change_due INTEGER NOT NULL, request TEXT NOT NULL
  );
  CREATE TABLE pos_sale_lines (
    sale_id TEXT NOT NULL REFERENCES pos_sales(id),
    product_id TEXT NOT NULL REFERENCES pos_products(id),
    sku TEXT NOT NULL, name TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0),
    price INTEGER NOT NULL, cost INTEGER NOT NULL,
    PRIMARY KEY(sale_id, product_id)
  );
  CREATE TABLE pos_stock_movements (
    id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES pos_products(id),
    delta INTEGER NOT NULL CHECK(delta != 0), reason TEXT NOT NULL,
    created_at TEXT NOT NULL, sale_id TEXT REFERENCES pos_sales(id)
  );
  CREATE INDEX pos_sales_date ON pos_sales(created_at);
  CREATE INDEX pos_movements_product ON pos_stock_movements(product_id, created_at);
`;

function rows(sqlite, sql, values = []) {
  const statement = sqlite.prepare(sql, values);
  try {
    const result = [];
    while (statement.step()) result.push(statement.getAsObject());
    return result;
  } finally {
    statement.free();
  }
}
function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}
function label(value, name, max = 120) {
  requireValue(typeof value === "string" && value.trim().length > 0 && value.trim().length <= max, `Enter a valid ${name}.`);
  return value.trim();
}
function integer(value, name, min = 0, max = 1000000000) {
  requireValue(Number.isSafeInteger(value) && value >= min && value <= max, `Invalid ${name}.`);
  return value;
}
function flag(value) {
  requireValue(typeof value === "boolean", "Invalid product settings.");
  return Number(value);
}
function product(sqlite, id) {
  const item = rows(sqlite, "SELECT * FROM pos_products WHERE id = ?", [label(id, "product ID", 36)])[0];
  requireValue(item, "Product no longer exists.");
  return item;
}
function movement(sqlite, id, delta, reason, createdAt, saleId = null) {
  if (delta !== 0) sqlite.run("INSERT INTO pos_stock_movements VALUES (?,?,?,?,?,?)",
    [randomUUID(), id, delta, reason, createdAt, saleId]);
}
function receiptNumber(number) {
  return "POS-" + String(number).padStart(6, "0");
}
function saleRecords(sqlite, id) {
  const sales = rows(sqlite, `SELECT number, id, customer, created_at AS createdAt, subtotal, discount, total, method, tendered, change_due AS changeDue
    FROM pos_sales ${id ? "WHERE id = ?" : ""} ORDER BY number DESC`, id ? [id] : []);
  const lines = rows(sqlite, `SELECT sale_id AS saleId, product_id AS productId, sku, name, quantity, price, cost
    FROM pos_sale_lines ${id ? "WHERE sale_id = ?" : ""} ORDER BY rowid`, id ? [id] : []);
  const grouped = new Map();
  for (const { saleId, ...line } of lines) {
    if (!grouped.has(saleId)) grouped.set(saleId, []);
    grouped.get(saleId).push(line);
  }
  return sales.map(({ number, ...sale }) => ({ ...sale, receipt: receiptNumber(number), lines: grouped.get(sale.id) || [] }));
}
function createPos(getSqlite, mutate) {
  return {
    read() {
      const sqlite = getSqlite();
      return {
        products: rows(sqlite, "SELECT * FROM pos_products ORDER BY name COLLATE NOCASE").map(item => ({
          ...item, tracked: Boolean(item.tracked), active: Boolean(item.active),
        })),
        sales: saleRecords(sqlite),
        movements: rows(sqlite, `SELECT m.id, m.product_id AS productId, p.name, m.delta, m.reason, m.created_at AS createdAt
          FROM pos_stock_movements m JOIN pos_products p ON p.id = m.product_id ORDER BY m.created_at DESC, m.rowid DESC`),
      };
    },
    saveProduct(request) {
      requireValue(request && typeof request === "object", "Invalid product.");
      const sku = label(request.sku, "SKU", 60);
      const name = label(request.name, "product name");
      const category = label(request.category, "category", 60);
      const price = integer(request.price, "selling price");
      const cost = integer(request.cost, "cost");
      const tracked = flag(request.tracked);
      const active = flag(request.active);
      const reorder = tracked ? integer(request.reorder, "reorder level", 0, 10000000) : 0;
      return mutate(sqlite => {
        if (request.id != null) {
          const existing = product(sqlite, request.id);
          requireValue(existing.tracked === tracked, "Stock tracking cannot be changed after creation.");
          requireValue(!rows(sqlite, "SELECT id FROM pos_products WHERE sku = ? AND id != ?", [sku, existing.id]).length, "SKU already exists.");
          sqlite.run("UPDATE pos_products SET sku=?, name=?, category=?, price=?, cost=?, reorder=?, active=? WHERE id=?",
            [sku, name, category, price, cost, reorder, active, existing.id]);
          return existing.id;
        }
        requireValue(!rows(sqlite, "SELECT id FROM pos_products WHERE sku = ?", [sku]).length, "SKU already exists.");
        const stock = tracked ? integer(request.stock, "opening stock", 0, 10000000) : 0;
        const id = randomUUID();
        sqlite.run("INSERT INTO pos_products VALUES (?,?,?,?,?,?,?,?,?,?)", [id, sku, name, category, price, cost, tracked, stock, reorder, active]);
        movement(sqlite, id, stock, "Opening stock", new Date().toISOString());
        return id;
      });
    },
    adjustStock(request) {
      requireValue(request && typeof request === "object", "Invalid stock adjustment.");
      const delta = integer(request.delta, "stock change", -10000000, 10000000);
      requireValue(delta !== 0, "Enter a non-zero stock change.");
      const reason = label(request.reason, "adjustment reason");
      return mutate(sqlite => {
        const item = product(sqlite, request.productId);
        requireValue(item.tracked, "This service does not track stock.");
        integer(item.stock + delta, "resulting stock", 0, 10000000);
        sqlite.run("UPDATE pos_products SET stock = stock + ? WHERE id = ?", [delta, item.id]);
        movement(sqlite, item.id, delta, reason, new Date().toISOString());
      });
    },
    checkout(request) {
      requireValue(request && typeof request === "object", "Invalid checkout.");
      const id = label(request.id, "sale ID", 36);
      requireValue(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id), "Invalid sale ID.");
      const customer = label(request.customer, "customer name");
      requireValue(["Cash", "Card", "Bank transfer"].includes(request.method), "Select a payment method.");
      requireValue(Array.isArray(request.lines) && request.lines.length > 0 && request.lines.length <= 100, "Add 1 to 100 products.");
      const items = request.lines.map(line => {
        requireValue(line && typeof line === "object", "Invalid sale line.");
        return {
          productId: label(line.productId, "product ID", 36),
          quantity: integer(line.quantity, "quantity", 1, 100000),
          price: integer(line.price, "unit price"),
        };
      });
      requireValue(new Set(items.map(item => item.productId)).size === items.length, "Duplicate sale products.");
      const discount = integer(request.discount, "discount", 0, 1000000000000);
      const tendered = integer(request.tendered, "amount received", 0, 1000000000000);
      const signature = JSON.stringify({ customer, method: request.method, items, discount, tendered });
      const previous = rows(getSqlite(), "SELECT request FROM pos_sales WHERE id = ?", [id])[0];
      if (previous) {
        requireValue(previous.request === signature, "Sale ID already used.");
        return saleRecords(getSqlite(), id)[0];
      }
      return mutate(sqlite => {
        const lines = items.map(line => {
          const item = product(sqlite, line.productId);
          requireValue(item.active, `${item.name} is inactive.`);
          requireValue(item.price === line.price, `${item.name} price changed. Refresh the cart.`);
          requireValue(!item.tracked || item.stock >= line.quantity, `Insufficient stock for ${item.name}.`);
          return { ...item, quantity: line.quantity };
        });
        const subtotal = integer(lines.reduce((sum, line) => sum + line.price * line.quantity, 0), "subtotal", 0, 1000000000000);
        requireValue(discount <= subtotal, "Discount exceeds subtotal.");
        const total = subtotal - discount;
        requireValue(request.method === "Cash" ? tendered >= total : tendered === total, "Payment amount does not match the balance.");
        const now = new Date().toISOString();
        sqlite.run("INSERT INTO pos_sales (id, customer, created_at, subtotal, discount, total, method, tendered, change_due, request) VALUES (?,?,?,?,?,?,?,?,?,?)",
          [id, customer, now, subtotal, discount, total, request.method, tendered, tendered - total, signature]);
        const number = rows(sqlite, "SELECT number FROM pos_sales WHERE id = ?", [id])[0].number;
        for (const line of lines) {
          sqlite.run("INSERT INTO pos_sale_lines VALUES (?,?,?,?,?,?,?)",
            [id, line.id, line.sku, line.name, line.quantity, line.price, line.cost]);
          if (line.tracked) {
            sqlite.run("UPDATE pos_products SET stock = stock - ? WHERE id = ?", [line.quantity, line.id]);
            movement(sqlite, line.id, -line.quantity, "Sale " + receiptNumber(number), now, id);
          }
        }
        const orderId = receiptNumber(number);
        const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
        sqlite.run("INSERT INTO orders VALUES (?,?,?,?,?,?,?)",
          [orderId, customer, "POS sale", quantity, total / 100, "Completed", now]);
        sqlite.run("INSERT INTO payments VALUES (?,?,?,?)", [id, orderId, total / 100, now]);
        return saleRecords(sqlite, id)[0];
      });
    },
  };
}
module.exports = { schema, createPos };
