import {
  BarChart3, Banknote, Barcode, CheckCircle2, ChevronRight, CreditCard, Download,
  FileText, History, Layers3, Minus, Package, Plus, Printer, RefreshCw, Search,
  ShoppingBag, ShoppingCart, Trash2, TrendingUp, Wallet, X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  cents, currency, dateKey, emptyPos, salesSummary, type PaymentMethod,
  type PosSnapshot, type Product, type ProductRequest, type Sale,
} from "./model";
import { downloadReceipt, receiptPdf } from "./receipt";
import { downloadFile } from "../design/files";
import "./pos.css";

type Tab = "Register" | "Inventory" | "Sales" | "Reports";
const tabs = [
  ["Register", ShoppingCart], ["Inventory", Package], ["Sales", History], ["Reports", BarChart3],
] as const;
const methods: PaymentMethod[] = ["Cash", "Card", "Bank transfer"];
const blankProduct: ProductRequest = {
  sku: "", name: "", category: "Printing", price: 0, cost: 0, tracked: false,
  stock: 0, reorder: 5, active: true,
};
const errorMessage = (error: unknown) => error instanceof Error ? error.message.replace(/^Error invoking remote method '[^']+': Error: /, "") : String(error);
const lowStock = (product: Product) => product.active && product.tracked && product.stock <= product.reorder;

function ProductEditor({ initial, close, save, busy }: {
  initial: ProductRequest; close: () => void; save: (product: ProductRequest) => Promise<void>; busy: boolean;
}) {
  const [form, setForm] = useState(initial);
  const [price, setPrice] = useState((initial.price / 100).toFixed(2));
  const [cost, setCost] = useState((initial.cost / 100).toFixed(2));
  const change = <K extends keyof ProductRequest>(key: K, value: ProductRequest[K]) => setForm(old => ({ ...old, [key]: value }));
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!Number.isFinite(cents(price)) || !Number.isFinite(cents(cost))) return;
    void save({ ...form, price: cents(price), cost: cents(cost) });
  }
  return (
    <form onSubmit={submit} className="pos-form">
      <div className="pos-modal-header"><div><h2>{initial.id ? "Edit product" : "New product or service"}</h2><p>Manage your catalog and pricing.</p></div><button type="button" className="pos-icon" onClick={close} aria-label="Close editor" disabled={busy}><X size={20} /></button></div>
      <label>Product name<input autoFocus required maxLength={120} value={form.name} onChange={e => change("name", e.target.value)} placeholder="e.g. A4 colour print" /></label>
      <div className="pos-two"><label>SKU / barcode<input required maxLength={60} value={form.sku} onChange={e => change("sku", e.target.value)} placeholder="A4-CLR" /></label><label>Category<input required maxLength={60} value={form.category} onChange={e => change("category", e.target.value)} /></label></div>
      <div className="pos-two"><label>Selling price (LKR)<input required type="number" min="0" max="10000000" step="0.01" value={price} onChange={e => setPrice(e.target.value)} /></label><label>Unit cost (LKR)<input required type="number" min="0" max="10000000" step="0.01" value={cost} onChange={e => setCost(e.target.value)} /></label></div>
      <label className="pos-check"><input type="checkbox" checked={form.tracked} disabled={!!initial.id} onChange={e => change("tracked", e.target.checked)} /> Track inventory for physical goods</label>
      {form.tracked && <div className="pos-two">{!initial.id && <label>Opening stock<input type="number" min="0" max="10000000" required value={form.stock} onChange={e => change("stock", Number(e.target.value))} /></label>}<label>Low stock threshold<input type="number" min="0" max="10000000" required value={form.reorder} onChange={e => change("reorder", Number(e.target.value))} /></label></div>}
      <label className="pos-check"><input type="checkbox" checked={form.active} onChange={e => change("active", e.target.checked)} /> Available for sale</label>
      <div className="pos-modal-actions"><button type="button" className="pos-secondary" onClick={close} disabled={busy}>Cancel</button><button className="pos-primary" disabled={busy}>{busy ? "Saving…" : "Save product"}</button></div>
    </form>
  );
}

function StockEditor({ product, close, save, busy }: {
  product: Product; close: () => void; save: (delta: number, reason: string) => Promise<void>; busy: boolean;
}) {
  const [delta, setDelta] = useState("1");
  const [reason, setReason] = useState("Stock received");
  const valid = Number.isInteger(Number(delta)) && Number(delta) !== 0 && product.stock + Number(delta) >= 0;
  return (
    <form className="pos-form" onSubmit={e => { e.preventDefault(); if (valid) void save(Number(delta), reason); }}>
      <div className="pos-modal-header"><div><h2>Adjust stock</h2><p>{product.name} · {product.stock} available</p></div><button type="button" className="pos-icon" disabled={busy} onClick={close} aria-label="Close stock adjustment"><X size={20} /></button></div>
      <label>Quantity change<input autoFocus type="number" step="1" min={-product.stock} max={10000000 - product.stock} required value={delta} onChange={e => setDelta(e.target.value)} /><small>Use a positive number to receive stock or a negative number to remove stock.</small></label>
      <label>Reason<input required maxLength={120} value={reason} onChange={e => setReason(e.target.value)} /></label>
      <div className="pos-stock-result">New balance <strong>{valid ? product.stock + Number(delta) : "—"}</strong></div>
      <div className="pos-modal-actions"><button type="button" className="pos-secondary" onClick={close} disabled={busy}>Cancel</button><button className="pos-primary" disabled={busy || !valid}>Save adjustment</button></div>
    </form>
  );
}

function CartLine({ product, quantity, busy, change }: {
  product: Product;
  quantity: number;
  busy: boolean;
  change: (product: Product, delta: number) => void;
}) {
  return (
    <div className="pos-cart-line">
      <div>
        <strong>{product.name}</strong>
        <small>{currency(product.price)} each</small>
      </div>
      <b>{currency(product.price * quantity)}</b>
      <div className="pos-qty">
        <button disabled={busy} onClick={() => change(product, -1)} aria-label={`Decrease ${product.name}`}><Minus size={15} /></button>
        <input
          aria-label={`Quantity for ${product.name}`}
          type="number"
          min={1}
          max={product.tracked ? Math.min(product.stock, 100000) : 100000}
          value={quantity}
          disabled={busy}
          onChange={event => {
            const next = Number(event.target.value);
            if (Number.isInteger(next) && next > 0) change(product, next - quantity);
          }}
        />
        <button disabled={busy || !product.active || (product.tracked && product.stock <= quantity)} onClick={() => change(product, 1)} aria-label={`Increase ${product.name}`}><Plus size={15} /></button>
      </div>
      <button className="pos-icon" disabled={busy} onClick={() => change(product, -quantity)} aria-label={`Remove ${product.name}`}><X size={16} /></button>
    </div>
  );
}

export default function PosStudio({ onSale }: { onSale: () => void }) {
  const api = window.printflow;
  const connected = !!api?.readPos;
  const [snapshot, setSnapshot] = useState<PosSnapshot>(emptyPos);
  const [tab, setTab] = useState<Tab>("Register");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customer, setCustomer] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("Cash");
  const [discount, setDiscount] = useState("0");
  const [discountMode, setDiscountMode] = useState<"amount" | "percent">("amount");
  const [cash, setCash] = useState("");
  const [editor, setEditor] = useState<ProductRequest | null>(null);
  const [stockEditor, setStockEditor] = useState<Product | null>(null);
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(connected);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [from, setFrom] = useState(dateKey(new Date()));
  const [to, setTo] = useState(dateKey(new Date()));
  const [salesQuery, setSalesQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const checkoutId = useRef(crypto.randomUUID());
  const lock = useRef(false);

  const refresh = useCallback(async () => {
    if (!api?.readPos) return;
    try { setSnapshot(await api.readPos()); }
    catch (err) { setError(errorMessage(err)); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(timer);
  }, [message]);

  function switchTab(next: Tab) {
    setTab(next); setQuery(""); setCategory("All"); setError(""); setMessage("");
  }
  const today = snapshot.sales.filter(sale => dateKey(sale.createdAt) === dateKey(new Date()));
  const todaySummary = salesSummary(today);
  const categories = Array.from(new Set(snapshot.products.filter(p => p.active).map(p => p.category))).sort();
  const items = snapshot.products.filter(p => (tab !== "Register" || p.active) &&
    (category === "All" || p.category === category) &&
    [p.name, p.sku, p.category].some(value => value.toLowerCase().includes(query.toLowerCase())));
  const cartLines = Object.entries(cart).flatMap(([id, quantity]) => {
    const product = snapshot.products.find(p => p.id === id);
    return product ? [{ product, quantity }] : [];
  });
  const quantity = cartLines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = cartLines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  const parsedDiscount = cents(discount || "0");
  const reduction = discountMode === "percent"
    ? Math.floor(subtotal / 10000) * parsedDiscount + Math.round((subtotal % 10000) * parsedDiscount / 10000)
    : parsedDiscount;
  const total = subtotal - reduction;
  const paid = method === "Cash" ? (cash.trim() ? cents(cash) : total) : total;
  const cartValid = cartLines.length > 0 && cartLines.every(({ product, quantity }) => product.active && (!product.tracked || product.stock >= quantity));
  const discountValid = Number.isSafeInteger(reduction) && reduction >= 0 && reduction <= subtotal && (discountMode !== "percent" || parsedDiscount <= 10000);
  const paymentValid = Number.isSafeInteger(paid) && paid >= total && paid <= 1000000000000;
  const canCheckout = connected && !busy && !loading && cartValid && discountValid && paymentValid && subtotal <= 1000000000000;
  const filteredSales = snapshot.sales.filter(sale =>
    (!from || dateKey(sale.createdAt) >= from) && (!to || dateKey(sale.createdAt) <= to) &&
    [sale.receipt, sale.customer, sale.method].some(value => value.toLowerCase().includes(salesQuery.toLowerCase())));
  const report = salesSummary(filteredSales);
  const tracked = snapshot.products.filter(p => p.tracked && p.active);
  const alerts = tracked.filter(lowStock);
  const inventoryValue = tracked.reduce((sum, p) => sum + p.stock * p.cost, 0);

  function changeQuantity(product: Product, delta: number) {
    if (busy || (!product.active && delta > 0)) return;
    setError("");
    const count = (cart[product.id] || 0) + delta;
    if (delta > 0 && count > 100000) { setError("Maximum quantity per product is 100,000."); return; }
    if (delta > 0 && product.tracked && count > product.stock) { setError(`Only ${product.stock} units available for ${product.name}.`); return; }
    if (count > 0 && !(product.id in cart) && Object.keys(cart).length >= 100) { setError("A sale supports up to 100 distinct products."); return; }
    setCart(old => {
      const next = { ...old };
      if (count <= 0) delete next[product.id]; else next[product.id] = count;
      return next;
    });
    checkoutId.current = crypto.randomUUID();
  }
  function clearCart() {
    setCart({}); setCustomer(""); setDiscount("0"); setCash(""); setMethod("Cash");
    checkoutId.current = crypto.randomUUID();
  }
  async function operation(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try { await task(); } catch (err) { setError(errorMessage(err)); }
    finally { lock.current = false; setBusy(false); }
  }
  async function checkout() {
    if (!canCheckout || !api?.checkoutPos) return;
    await operation(async () => {
      const sale = await api.checkoutPos!({
        id: checkoutId.current, customer: customer.trim() || "Walk-in customer", method,
        lines: cartLines.map(({ product, quantity }) => ({ productId: product.id, quantity, price: product.price })),
        discount: reduction, tendered: paid,
      });
      clearCart(); setReceipt(sale); onSale();
      await refresh();
    });
  }
  async function saveProduct(product: ProductRequest) {
    await operation(async () => {
      await api!.savePosProduct!(product); setEditor(null); await refresh(); setMessage("Product saved.");
    });
  }
  async function saveStock(delta: number, reason: string) {
    if (!stockEditor) return;
    await operation(async () => {
      await api!.adjustPosStock!({ productId: stockEditor.id, delta, reason });
      setStockEditor(null); await refresh(); setMessage("Stock balance updated.");
    });
  }
  function exportSales() {
    const cell = (value: string | number) => {
      const text = String(value);
      return '"' + (/^\s*[=+@-]/.test(text) ? "'" + text : text).replaceAll('"', '""') + '"';
    };
    const csv = [["Receipt", "Date", "Customer", "Method", "Subtotal LKR", "Discount LKR", "Total LKR", "Cost LKR"],
      ...filteredSales.map(s => [s.receipt, s.createdAt, s.customer, s.method, (s.subtotal / 100).toFixed(2), (s.discount / 100).toFixed(2), (s.total / 100).toFixed(2), (s.lines.reduce((n, line) => n + line.cost * line.quantity, 0) / 100).toFixed(2)])]
      .map(row => row.map(cell).join(",")).join("\r\n");
    downloadFile(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }), "printflow-pos-sales.csv");
  }
  function scan(code: string) {
    const found = snapshot.products.find(p => p.active && p.sku.toLowerCase() === code.trim().toLowerCase());
    if (!found) return;
    changeQuantity(found, 1); setQuery(""); searchRef.current?.focus();
  }
  const changed = () => { checkoutId.current = crypto.randomUUID(); };

  return (
    <main className="pos" aria-label="Point of sale">
      <header className="pos-heading">
        <div><div className="pos-kicker"><span className="pos-status-dot" /> {connected ? "LOCAL REGISTER" : "BROWSER PREVIEW"}</div><h1>Point of sale<span>.</span></h1><p>Manage sales, stock and receipts in one workspace.</p></div>
        <button className="pos-secondary" onClick={() => void refresh()} disabled={!connected || busy}><RefreshCw size={16} /> Refresh</button>
      </header>
      {!connected && <div className="pos-banner">Open PrintFlow AI using the desktop app to create products, record sales and access your local SQLite database.</div>}
      {error && <div className="pos-banner pos-error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={16} /></button></div>}
      {message && <div className="pos-banner pos-success" role="status"><CheckCircle2 size={17} />{message}<button onClick={() => setMessage("")} aria-label="Dismiss message"><X size={16} /></button></div>}
      <div className="pos-stats">
        <div><span className="pos-stat-icon lilac"><Wallet size={20} /></span><span>Today's sales<strong>{currency(todaySummary.revenue)}</strong></span></div>
        <div><span className="pos-stat-icon teal"><ShoppingBag size={20} /></span><span>Transactions today<strong>{today.length}</strong></span></div>
        <div><span className="pos-stat-icon blue"><Package size={20} /></span><span>Active products<strong>{snapshot.products.filter(p => p.active).length}</strong></span></div>
        <div><span className="pos-stat-icon amber"><Layers3 size={20} /></span><span>Low stock items<strong>{alerts.length}</strong></span></div>
      </div>
      <nav className="pos-tabs" aria-label="POS sections">{tabs.map(([name, Icon]) => <button key={name} className={tab === name ? "selected" : ""} aria-current={tab === name ? "page" : undefined} onClick={() => switchTab(name)}><Icon size={18} /> {name}</button>)}</nav>
      {tab === "Register" && <div className="pos-register">
        <section className="pos-catalog">
          <div className="pos-section-heading"><div><h2>Product catalog</h2><p>Choose items or scan a barcode to start a sale.</p></div><button className="pos-secondary" disabled={!connected || busy} onClick={() => setEditor(blankProduct)}><Plus size={17} /> Add product</button></div>
          <label className="pos-search"><Search size={18} /><input ref={searchRef} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); scan(query); } }} placeholder="Search products, SKU or scan barcode" aria-label="Search or scan products" /><Barcode size={19} /></label>
          <div className="pos-categories">{["All", ...categories.filter(c => c !== "All")].map(c => <button key={c} className={category === c ? "active" : ""} onClick={() => setCategory(c)}>{c === "All" ? "All products" : c}</button>)}</div>
          {loading ? <div className="pos-empty">Loading catalog…</div> : items.length ? <div className="pos-product-grid">{items.map((p, index) => <button className="pos-product" key={p.id} disabled={busy || (p.tracked && p.stock <= (cart[p.id] || 0))} onClick={() => changeQuantity(p, 1)}><div className="pos-product-top"><span className={`pos-product-icon tone-${index % 4}`}>{p.tracked ? <Package size={25} /> : <FileText size={25} />}</span>{cart[p.id] ? <span className="pos-count">{cart[p.id]} in cart</span> : <span className={`pos-stock-tag ${lowStock(p) ? "low" : ""}`}>{p.tracked ? `${p.stock} available` : "Service"}</span>}</div><small>{p.category} · {p.sku}</small><strong>{p.name}</strong><div className="pos-product-bottom"><b>{currency(p.price)}</b><span><Plus size={18} /></span></div></button>)}</div> : <div className="pos-empty"><Package size={36} /><h3>{snapshot.products.length ? "No matching products" : "Your catalog is empty"}</h3><p>{snapshot.products.length ? "Try a different search or category." : "Add your printing services and physical products to start selling."}</p>{!snapshot.products.length && <button className="pos-primary" disabled={!connected} onClick={() => setEditor(blankProduct)}><Plus size={16} /> Create first product</button>}</div>}
        </section>
        <aside className="pos-cart">
          <div className="pos-section-heading"><div><h2><ShoppingCart size={20} /> Current sale</h2><p>{quantity} items · Walk-in register</p></div><button className="pos-icon" aria-label="Clear cart" title="Clear cart" disabled={!quantity || busy} onClick={clearCart}><Trash2 size={18} /></button></div>
          <label className="pos-field">Customer<input maxLength={120} placeholder="Walk-in customer" value={customer} disabled={busy} onChange={e => { setCustomer(e.target.value); changed(); }} /></label>
          <div className="pos-cart-lines">
            {cartLines.length ? cartLines.map(({ product, quantity }) => (
              <CartLine key={product.id} product={product} quantity={quantity} busy={busy} change={changeQuantity} />
            )) : <div className="pos-cart-empty"><ShoppingBag size={35} /><strong>Cart is empty</strong><span>Select a product to begin.</span></div>}
          </div>
          <div className="pos-totals"><div><span>Subtotal</span><b>{currency(subtotal)}</b></div><label className="pos-discount"><span>Discount</span><select aria-label="Discount type" value={discountMode} disabled={busy} onChange={e => { setDiscountMode(e.target.value as "amount" | "percent"); setDiscount("0"); changed(); }}><option value="amount">LKR</option><option value="percent">%</option></select><input aria-label="Discount value" type="number" min="0" step=".01" value={discount} disabled={busy} onChange={e => { setDiscount(e.target.value); changed(); }} /></label><div className="pos-grand-total"><span>Total</span><strong>{Number.isFinite(total) && total >= 0 ? currency(total) : "—"}</strong></div></div>
          <div className="pos-payment"><span>Payment method</span><div>{methods.map(m => <button key={m} className={method === m ? "active" : ""} disabled={busy} onClick={() => { setMethod(m); changed(); }}>{m === "Cash" ? <Banknote size={19} /> : m === "Card" ? <CreditCard size={19} /> : <Wallet size={19} />}{m}</button>)}</div></div>
          {method === "Cash" && <div className="pos-cash"><label className="pos-field">Cash received (LKR)<input type="number" step=".01" min="0" value={cash} placeholder={Number.isFinite(total) && total >= 0 ? (total / 100).toFixed(2) : "0.00"} disabled={busy} onChange={e => { setCash(e.target.value); changed(); }} /></label><div><span>{paid < total ? "Balance due" : "Change"}</span><strong>{Number.isFinite(paid - total) ? currency(Math.abs(paid - total)) : "—"}</strong></div></div>}
          {method !== "Cash" && <p className="pos-payment-note">Confirm payment on your card terminal or bank account before completing the sale.</p>}
          {quantity > 0 && !discountValid && <p className="pos-payment-note" role="status">Enter a valid discount within the sale subtotal.</p>}
          {quantity > 0 && discountValid && !paymentValid && <p className="pos-payment-note" role="status">Enter enough cash to cover the sale total.</p>}
          {quantity > 0 && !cartValid && <p className="pos-payment-note" role="status">Check stock availability or remove inactive products.</p>}
          <button className="pos-primary pos-checkout" disabled={!canCheckout} onClick={() => void checkout()}><CheckCircle2 size={19} /><span>{busy ? "Processing…" : "Complete sale"}</span><ChevronRight size={18} /></button>
        </aside>
      </div>}
      {tab === "Inventory" && <section className="pos-panel">
        <div className="pos-section-heading"><div><h2>Inventory & services</h2><p>{tracked.length} stock-tracked products · {currency(inventoryValue)} inventory cost</p></div><button className="pos-primary" disabled={!connected || busy} onClick={() => setEditor(blankProduct)}><Plus size={17} /> Add product</button></div>
        <label className="pos-search"><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search inventory" aria-label="Search inventory" /></label>
        <div className="pos-table-wrap"><table className="pos-table"><thead><tr><th>Product / SKU</th><th>Category</th><th>Price</th><th>Cost</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>{items.map(p => <tr key={p.id}><td><strong>{p.name}</strong><small>{p.sku}</small></td><td>{p.category}</td><td>{currency(p.price)}</td><td>{currency(p.cost)}</td><td>{p.tracked ? p.stock : "Service"}</td><td><span className={`pos-stock-tag ${lowStock(p) ? "low" : ""}`}>{!p.active ? "Inactive" : lowStock(p) ? "Low stock" : "Active"}</span></td><td><div className="pos-row-actions"><button onClick={() => setEditor(p)} disabled={busy}>Edit</button>{p.tracked && <button onClick={() => setStockEditor(p)} disabled={busy}>Adjust stock</button>}</div></td></tr>)}</tbody></table>{!items.length && <div className="pos-empty">No products to display.</div>}</div>
        <div className="pos-section-heading pos-movements-heading"><div><h2>Stock activity</h2><p>Opening balances, adjustments and sales.</p></div></div>
        <div className="pos-table-wrap"><table className="pos-table"><thead><tr><th>Date</th><th>Product</th><th>Change</th><th>Reason</th></tr></thead><tbody>{snapshot.movements.slice(0, 100).map(m => <tr key={m.id}><td>{new Date(m.createdAt).toLocaleString("en-LK")}</td><td>{m.name}</td><td className={m.delta > 0 ? "pos-positive" : ""}>{m.delta > 0 ? "+" : ""}{m.delta}</td><td>{m.reason}</td></tr>)}</tbody></table>{!snapshot.movements.length && <div className="pos-empty">Stock activity will appear here.</div>}</div>
      </section>}
      {(tab === "Sales" || tab === "Reports") && <section className="pos-panel">
        <div className="pos-section-heading"><div><h2>{tab === "Sales" ? "Sales history" : "Sales performance"}</h2><p>Review completed transactions and recorded payments.</p></div><button className="pos-secondary" onClick={exportSales} disabled={!filteredSales.length}><Download size={16} /> Export CSV</button></div>
        <div className="pos-filters"><label className="pos-field">From<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label className="pos-field">To<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label><label className="pos-field pos-grow">Search sales<input value={salesQuery} onChange={e => setSalesQuery(e.target.value)} placeholder="Receipt, customer or payment method" /></label><button className="pos-secondary" onClick={() => { setFrom(""); setTo(""); setSalesQuery(""); }}>All time</button></div>
        <div className="pos-report-stats"><div><span>Net sales</span><strong>{currency(report.revenue)}</strong></div><div><span>Transactions</span><strong>{filteredSales.length}</strong></div><div><span>Units sold</span><strong>{report.items}</strong></div><div><span>Gross profit</span><strong>{currency(report.profit)}</strong></div></div>
        {tab === "Reports" && <div className="pos-report-grid"><div className="pos-report-card"><h3><TrendingUp size={18} /> Payment breakdown</h3>{methods.map(m => { const value = filteredSales.filter(s => s.method === m).reduce((sum, s) => sum + s.total, 0); return <div className="pos-report-bar" key={m}><span>{m}</span><strong>{currency(value)}</strong><div><i style={{ width: `${report.revenue ? value / report.revenue * 100 : 0}%` }} /></div></div>; })}</div><div className="pos-report-card"><h3><ShoppingBag size={18} /> Sales overview</h3><div className="pos-report-line"><span>Average transaction</span><strong>{currency(filteredSales.length ? Math.round(report.revenue / filteredSales.length) : 0)}</strong></div><div className="pos-report-line"><span>Total discounts</span><strong>{currency(report.discounts)}</strong></div><div className="pos-report-line"><span>Cost of goods/services sold</span><strong>{currency(report.revenue - report.profit)}</strong></div></div></div>}
        <div className="pos-table-wrap"><table className="pos-table"><thead><tr><th>Receipt</th><th>Customer</th><th>Date</th><th>Payment</th><th>Total</th><th /></tr></thead><tbody>{filteredSales.map(s => <tr key={s.id}><td><strong>{s.receipt}</strong><small>Completed</small></td><td>{s.customer}</td><td>{new Date(s.createdAt).toLocaleString("en-LK")}</td><td>{s.method}</td><td><strong>{currency(s.total)}</strong></td><td><button className="pos-secondary" onClick={() => setReceipt(s)}><FileText size={15} /> Receipt</button></td></tr>)}</tbody></table>{!filteredSales.length && <div className="pos-empty"><History size={30} /><h3>No sales for this period</h3><p>Completed sales will appear here.</p></div>}</div>
      </section>}
      {(editor || stockEditor || receipt) && <div className="pos-overlay" role="presentation"><div className="pos-modal" role="dialog" aria-modal="true" aria-label={receipt ? "Sale receipt" : editor ? "Product editor" : "Stock adjustment"}>{error && <div className="pos-banner pos-error" role="alert">{error}</div>}
        {editor && <ProductEditor initial={editor} close={() => { setEditor(null); setError(""); }} save={saveProduct} busy={busy} />}
        {stockEditor && <StockEditor product={stockEditor} close={() => { setStockEditor(null); setError(""); }} save={saveStock} busy={busy} />}
        {receipt && <div className="pos-receipt"><div className="pos-modal-header"><div><h2><CheckCircle2 size={21} /> Sale completed</h2><p>{receipt.receipt} · {new Date(receipt.createdAt).toLocaleString("en-LK")}</p></div><button className="pos-icon" disabled={busy} onClick={() => setReceipt(null)} aria-label="Close receipt"><X size={20} /></button></div><div className="pos-receipt-paper"><h3>PrintFlow AI</h3><p>{receipt.customer}</p>{receipt.lines.map(line => <div key={line.productId}><span>{line.name}<small>{line.quantity} × {currency(line.price)}</small></span><b>{currency(line.quantity * line.price)}</b></div>)}<div><span>Subtotal</span><b>{currency(receipt.subtotal)}</b></div><div><span>Discount</span><b>{currency(receipt.discount)}</b></div><div className="pos-receipt-total"><span>Total</span><b>{currency(receipt.total)}</b></div><div><span>{receipt.method} received</span><b>{currency(receipt.tendered)}</b></div><div><span>Change</span><b>{currency(receipt.changeDue)}</b></div></div><div className="pos-modal-actions"><button className="pos-secondary" disabled={busy} onClick={() => void operation(() => downloadReceipt(receipt))}><Download size={16} /> PDF</button>{api?.printPdf && <button className="pos-secondary" disabled={busy} onClick={() => void operation(async () => api.printPdf!(Array.from(await receiptPdf(receipt))))}><Printer size={16} /> Print preview</button>}<button className="pos-primary" disabled={busy} onClick={() => setReceipt(null)}>Done</button></div></div>}
      </div></div>}
    </main>
  );
}
