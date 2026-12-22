import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, ClipboardList, Clock3, Download, Edit3, PackageCheck, Plus, Printer, RefreshCw, Search, Users, Wallet, X } from "lucide-react";
import { statuses } from "../../model";
import { cents } from "../pos/model";
import { downloadFile } from "../design/files";
import { blankCustomer, blankOrder, cash, customerOrders, emptyWorkspace, matches, type Customer, type CustomerRequest, type JobStatus, type OrderRequest, type WorkspaceJob, type WorkspaceOrder } from "./model";
import "../pos/pos.css";
import "./workspace.css";

export type WorkspacePage = "Orders" | "Print queue" | "Customers";
const displayDate = (value: string) => value ? new Date(value).toLocaleDateString("en-LK", { dateStyle: "medium" }) : "—";
const errorText = (error: unknown) => error instanceof Error ? error.message.replace(/^Error invoking remote method '[^']+': Error: /, "") : String(error);
const outstanding = (order: WorkspaceOrder) => order.status === "Cancelled" ? 0 : Math.max(0, Math.round((order.total - order.paid) * 100));

function Badge({ status }: { status: string }) {
  const color = status.toLowerCase().replaceAll(" ", "-");
  return <span className={`workspace-badge workspace-${color}`}>{status}</span>;
}
function Modal({ title, close, children, busy }: { title: string; close: () => void; children: ReactNode; busy: boolean }) {
  return (
    <div className="pos-overlay">
      <div className="pos-modal workspace-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="pos-modal-header">
          <h2>{title}</h2>
          <button className="pos-icon" disabled={busy} onClick={close} aria-label="Close dialog"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
function OrderEditor({ initial, customers, save, busy }: {
  initial: OrderRequest; customers: Customer[]; save: (value: OrderRequest) => void; busy: boolean;
}) {
  const [form, setForm] = useState(initial);
  const [total, setTotal] = useState((initial.total / 100).toFixed(2));
  const update = <K extends keyof OrderRequest>(key: K, value: OrderRequest[K]) => setForm(old => ({ ...old, [key]: value }));
  function submit(event: FormEvent) {
    event.preventDefault();
    if (Number.isFinite(cents(total))) save({ ...form, total: cents(total) });
  }
  return (
    <form className="pos-form workspace-form" onSubmit={submit}>
      <label>Saved customer
        <select value={form.customerId || ""} onChange={event => {
          const profile = customers.find(customer => customer.id === event.target.value);
          setForm(old => ({ ...old, customerId: profile?.id || null, customer: profile?.name || "" }));
        }}>
          <option value="">Enter customer manually</option>
          {customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? ` · ${customer.phone}` : ""}</option>)}
        </select>
      </label>
      <label>Customer name<input required maxLength={120} value={form.customer} onChange={event => update("customer", event.target.value)} readOnly={!!form.customerId} /></label>
      <label>Print service<input required maxLength={160} value={form.service} onChange={event => update("service", event.target.value)} placeholder="e.g. 500 business cards" list="workspace-services" /></label>
      <datalist id="workspace-services">
        {["Business cards", "ID cards", "Certificates", "Document printing", "Numbered bill books", "Labels & stickers", "Tickets", "Calendars", "Flyers", "Binding & lamination"].map(service => <option key={service} value={service} />)}
      </datalist>
      <div className="pos-two">
        <label>Quantity<input type="number" required min={1} max={1000000} value={form.quantity} onChange={event => update("quantity", Number(event.target.value))} /></label>
        <label>Total (LKR)<input type="number" required min={0} max={10000000000} step=".01" value={total} onChange={event => setTotal(event.target.value)} /></label>
      </div>
      <div className="pos-two">
        <label>Due date<input type="date" value={form.dueDate} onChange={event => update("dueDate", event.target.value)} /></label>
        <label>Priority<select value={form.priority} onChange={event => update("priority", event.target.value as OrderRequest["priority"])}><option>Normal</option><option>Urgent</option></select></label>
      </div>
      <label>Job instructions<textarea value={form.notes} maxLength={2000} rows={3} placeholder="Paper, finishing, dimensions, delivery instructions…" onChange={event => update("notes", event.target.value)} /></label>
      <div className="pos-modal-actions"><button className="pos-primary" disabled={busy}>{busy ? "Saving…" : "Save order"}</button></div>
    </form>
  );
}
function CustomerEditor({ initial, save, busy }: { initial: CustomerRequest; save: (value: CustomerRequest) => void; busy: boolean }) {
  const [form, setForm] = useState(initial);
  const update = (key: keyof CustomerRequest, value: string) => setForm(old => ({ ...old, [key]: value }));
  return (
    <form className="pos-form workspace-form" onSubmit={event => { event.preventDefault(); save(form); }}>
      <label>Customer / business name<input autoFocus required maxLength={120} value={form.name} onChange={event => update("name", event.target.value)} /></label>
      <div className="pos-two">
        <label>Phone<input type="tel" maxLength={40} value={form.phone} onChange={event => update("phone", event.target.value)} /></label>
        <label>Email<input type="email" maxLength={160} value={form.email} onChange={event => update("email", event.target.value)} /></label>
      </div>
      <label>Address<textarea rows={2} maxLength={500} value={form.address} onChange={event => update("address", event.target.value)} /></label>
      <label>Notes<textarea rows={3} maxLength={1000} value={form.notes} onChange={event => update("notes", event.target.value)} /></label>
      <div className="pos-modal-actions"><button className="pos-primary" disabled={busy}>{busy ? "Saving…" : "Save customer"}</button></div>
    </form>
  );
}
const jobActions: Record<JobStatus, { status: Exclude<JobStatus, "submitted">; label: string }[]> = {
  queued: [{ status: "printing", label: "Start production" }, { status: "failed", label: "Mark failed" }],
  printing: [{ status: "completed", label: "Mark completed" }, { status: "failed", label: "Mark failed" }],
  submitted: [{ status: "printing", label: "Start production" }, { status: "completed", label: "Mark completed" }, { status: "failed", label: "Mark failed" }],
  failed: [{ status: "queued", label: "Requeue" }],
  completed: [],
};

export default function WorkspaceStudio({ page, onChanged, navigate }: {
  page: WorkspacePage; onChanged: () => void; navigate: (page: WorkspacePage) => void;
}) {
  const api = window.printflow;
  const connected = Boolean(api?.readWorkspace);
  const [data, setData] = useState(emptyWorkspace);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(connected);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [customerEditor, setCustomerEditor] = useState<CustomerRequest | null>(null);
  const [orderEditor, setOrderEditor] = useState<OrderRequest | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [profile, setProfile] = useState<string | null>(null);
  const [payment, setPayment] = useState("");
  const paymentId = useRef(crypto.randomUUID());
  const [jobEditor, setJobEditor] = useState<{ job: WorkspaceJob; status: Exclude<JobStatus, "submitted">; label: string } | null>(null);
  const [jobNotes, setJobNotes] = useState("");
  const lock = useRef(false);
  const load = useCallback(async () => {
    try { if (api?.readWorkspace) setData(await api.readWorkspace()); }
    catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(timer);
  }, [message]);
  async function mutate(task: () => Promise<unknown>, success: string) {
    if (lock.current || !connected) return;
    lock.current = true;
    setBusy(true); setError(""); setMessage("");
    try {
      await task();
      await load();
      onChanged();
      setMessage(success);
    } catch (err) { setError(errorText(err)); }
    finally { lock.current = false; setBusy(false); }
  }
  const selectedOrder = data.orders.find(order => order.id === selected);
  const selectedCustomer = data.customers.find(customer => customer.id === profile);
  const orderList = data.orders.filter(order => (filter === "All" || order.status === filter) && matches(query, order.id, order.customer, order.service));
  const jobList = data.jobs.filter(job => (filter === "All" || job.status === filter) && matches(query, job.orderId, job.customer, job.service));
  const unregistered = Array.from(new Set(data.orders.filter(order => !order.customerId).map(order => order.customer)))
    .filter(name => !data.customers.some(customer => customer.name.trim().toLowerCase() === name.trim().toLowerCase()));
  const customers = data.customers.filter(customer => matches(query, customer.name, customer.phone, customer.email));
  const pending = data.orders.filter(order => order.status === "Awaiting Operator Approval").length;
  const active = data.jobs.filter(job => ["queued","printing","submitted"].includes(job.status)).length;
  const balance = data.orders.filter(order => order.status !== "Cancelled").reduce((sum, order) => sum + outstanding(order), 0);
  const stats = page === "Orders" ? [
    ["All orders", data.orders.length, ClipboardList, "lilac"],
    ["Awaiting approval", pending, Clock3, "amber"],
    ["Completed", data.orders.filter(order => order.status === "Completed").length, CheckCircle2, "teal"],
    ["Outstanding", cash(balance / 100), Wallet, "blue"],
  ] as const : page === "Print queue" ? [
    ["Active jobs", active, Printer, "lilac"],
    ["Queued", data.jobs.filter(job => job.status === "queued").length, Clock3, "amber"],
    ["In production", data.jobs.filter(job => ["printing","submitted"].includes(job.status)).length, Printer, "blue"],
    ["Completed", data.jobs.filter(job => job.status === "completed").length, PackageCheck, "teal"],
  ] as const : [
    ["Customer profiles", data.customers.length, Users, "lilac"],
    ["Unregistered names", unregistered.length, Users, "blue"],
    ["Orders recorded", data.orders.length, ClipboardList, "teal"],
    ["Outstanding", cash(balance / 100), Wallet, "amber"],
  ] as const;
  function editOrder(order: WorkspaceOrder) {
    setOrderEditor({ ...order, total: Math.round(order.total * 100) });
  }
  function exportOrders() {
    const cell = (value: string | number) => {
      const text = String(value);
      return '"' + (/^\s*[=+@-]/.test(text) ? "'" + text : text).replaceAll('"', '""') + '"';
    };
    const csv = [["Order", "Customer", "Service", "Quantity", "Total LKR", "Paid LKR", "Status", "Due date"],
      ...orderList.map(order => [order.id, order.customer, order.service, order.quantity, order.total, order.paid, order.status, order.dueDate])]
      .map(row => row.map(cell).join(",")).join("\r\n");
    downloadFile(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }), "printflow-orders.csv");
  }
  const close = () => { setSelected(null); setProfile(null); setOrderEditor(null); setCustomerEditor(null); setJobEditor(null); setPayment(""); paymentId.current=crypto.randomUUID(); setError(""); };
  function orderAction(id: string, action: "review" | "queue" | "cancel") {
    if (action === "cancel" && !window.confirm("Cancel this order?")) return;
    void mutate(() => api!.orderAction!({ id, action }), action === "queue" ? "Order approved and added to Print Queue." : "Order status updated.");
  }
  function openJob(job: WorkspaceJob, action: typeof jobActions[JobStatus][number]) {
    setJobEditor({ job, ...action }); setJobNotes(job.notes);
  }

  return (
    <main className="pos workspace-studio">
      <header className="pos-heading">
        <div>
          <div className="pos-kicker"><span className="pos-status-dot" /> LOCAL WORKSPACE</div>
          <h1>{page === "Print queue" ? "Print Queue" : page}<span>.</span></h1>
          <p>{page === "Orders" ? "Manage customer orders from quotation to production." : page === "Print queue" ? "Track approved jobs, deadlines and production progress." : "Manage customer profiles and their order history."}</p>
        </div>
        <div className="workspace-actions">
          <button className="pos-secondary" disabled={!connected || busy} onClick={() => void load()}><RefreshCw size={16} /> Refresh</button>
          {page === "Orders" && <button className="pos-primary" disabled={!connected || busy} onClick={() => setOrderEditor(blankOrder)}><Plus size={17} /> New order</button>}
          {page === "Customers" && <button className="pos-primary" disabled={!connected || busy} onClick={() => setCustomerEditor(blankCustomer)}><Plus size={17} /> New customer</button>}
          {page === "Print queue" && <button className="pos-primary" onClick={() => navigate("Orders")}><ClipboardList size={17} /> View orders</button>}
        </div>
      </header>
      {!connected && <div className="pos-banner">Open the desktop app to manage your local business database.</div>}
      {error && <div role="alert" className="pos-banner pos-error">{error}<button aria-label="Dismiss error" onClick={() => setError("")}><X size={16} /></button></div>}
      {message && <div role="status" className="pos-banner pos-success"><CheckCircle2 size={17} />{message}</div>}
      <div className="pos-stats">{stats.map(([label, value, Icon, style]) => (
        <div key={label}><span className={`pos-stat-icon ${style}`}><Icon size={20} /></span><span>{label}<strong>{value}</strong></span></div>
      ))}</div>
      <section className="pos-panel">
        <div className="pos-section-heading">
          <div><h2>{page === "Orders" ? "Order register" : page === "Print queue" ? "Production jobs" : "Customer directory"}</h2><p>{page === "Print queue" ? "Job status is recorded by the operator." : "Live records from your local workspace."}</p></div>
          {page === "Orders" && <button className="pos-secondary" disabled={!orderList.length} onClick={exportOrders}><Download size={16} /> Export CSV</button>}
        </div>
        <div className="workspace-filters">
          <label className="pos-search"><Search size={18} /><input aria-label={`Search ${page}`} placeholder={page === "Customers" ? "Search name, phone or email" : "Search order number, customer or service"} value={query} onChange={event => setQuery(event.target.value)} /></label>
          {page !== "Customers" && <select aria-label="Filter status" value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="All">All statuses</option>
            {(page === "Orders" ? statuses : Object.keys(jobActions)).map(status => <option key={status}>{status}</option>)}
          </select>}
        </div>
        {loading ? <div className="pos-empty">Loading records…</div> : page === "Orders" ? (
          <div className="pos-table-wrap">
            <table className="pos-table"><thead><tr><th>Order number / service</th><th>Customer</th><th>Due date</th><th>Quantity</th><th>Total / balance</th><th>Status</th><th /></tr></thead>
              <tbody>{orderList.map(order => <tr key={order.id}>
                <td><strong>{order.id}</strong><small>{order.service}</small></td><td>{order.customer}</td>
                <td>{displayDate(order.dueDate)}{order.priority === "Urgent" && <small className="workspace-urgent">Urgent</small>}</td>
                <td>{order.quantity}</td><td><strong>{cash(order.total)}</strong><small>{cash(outstanding(order) / 100)} due</small></td>
                <td><Badge status={order.status} /></td>
                <td><button className="pos-secondary" onClick={() => { setSelected(order.id); setPayment(""); paymentId.current=crypto.randomUUID(); }}><ArrowRight size={16} /> View</button></td>
              </tr>)}</tbody>
            </table>
            {!orderList.length && <div className="pos-empty"><ClipboardList size={34} /><h3>No matching orders</h3><p>Create a new order to start managing production.</p></div>}
          </div>
        ) : page === "Print queue" ? (
          <div className="workspace-jobs">
            {jobList.map(job => {
              const order = data.orders.find(item => item.id === job.orderId);
              return <article className="workspace-job" key={job.id}>
                <div className="workspace-job-top"><span className="pos-stat-icon lilac"><Printer size={22} /></span><Badge status={job.status} /></div>
                <h3>{job.service}</h3><p>{job.customer} · {job.orderId}</p>
                <dl><div><dt>Quantity</dt><dd>{job.quantity}</dd></div><div><dt>Due</dt><dd>{displayDate(job.dueDate)}</dd></div><div><dt>Priority</dt><dd>{job.priority}</dd></div></dl>
                <p className="workspace-job-note">{job.notes || order?.notes || "No production instructions."}</p>
                <small>Updated {new Date(job.updatedAt).toLocaleString("en-LK")}</small>
                <div className="workspace-actions">{order?.status === "Cancelled" ? <Badge status="Cancelled" /> : jobActions[job.status].map((action, index) => <button key={action.status} className={index === 0 ? "pos-primary" : "pos-secondary"} disabled={busy || order?.status === "Completed"} onClick={() => openJob(job, action)}>{action.label}</button>)}</div>
              </article>;
            })}
            {!jobList.length && <div className="pos-empty"><Printer size={36} /><h3>No production jobs</h3><p>Review and approve an order to add it to the queue.</p><button className="pos-primary" onClick={() => navigate("Orders")}>View orders <ArrowRight size={16} /></button></div>}
          </div>
        ) : (
          <>
            <div className="workspace-customers">
              {customers.map(customer => {
                const orders = customerOrders(customer, data.orders, data.customers);
                const due = orders.filter(order => order.status !== "Cancelled").reduce((sum, order) => sum + outstanding(order), 0);
                return <button className="workspace-customer" key={customer.id} onClick={() => setProfile(customer.id)}>
                  <span className="workspace-avatar">{customer.name.split(/\s+/).slice(0, 2).map(value => value[0]).join("").toUpperCase()}</span>
                  <span><strong>{customer.name}</strong><small>{customer.phone || customer.email || "No contact details"}</small></span>
                  <span className="workspace-customer-summary"><b>{orders.length} orders</b><small>{cash(due / 100)} due</small></span><ArrowRight size={16} />
                </button>;
              })}
              {!customers.length && <div className="pos-empty"><Users size={34} /><h3>No matching profiles</h3><p>Add customer contact information to build a local directory.</p></div>}
            </div>
            {unregistered.filter(name => matches(query, name)).length > 0 && <>
              <div className="pos-section-heading pos-movements-heading"><div><h2>Names from past sales and orders</h2><p>Create a profile for a recorded customer.</p></div></div>
              <div className="workspace-customers">{unregistered.filter(name => matches(query, name)).map(name => <button key={name} className="workspace-customer" disabled={!connected} onClick={() => setCustomerEditor({ ...blankCustomer, name })}><span className="workspace-avatar"><Users size={19} /></span><span><strong>{name}</strong><small>Unregistered</small></span><span className="workspace-customer-summary">Create profile</span><Plus size={17} /></button>)}</div>
            </>}
          </>
        )}
      </section>
      {customerEditor && <Modal title={customerEditor.id ? "Edit customer" : "New customer"} close={() => setCustomerEditor(null)} busy={busy}>
        {error && <div className="pos-banner pos-error">{error}</div>}
        <CustomerEditor initial={customerEditor} busy={busy} save={value => void mutate(async () => { await api!.saveCustomer!(value); setCustomerEditor(null); }, "Customer saved.")} />
      </Modal>}
      {orderEditor && <Modal title={orderEditor.id ? "Edit order" : "New order"} busy={busy} close={() => setOrderEditor(null)}>
        {error && <div className="pos-banner pos-error">{error}</div>}
        <OrderEditor initial={orderEditor} customers={data.customers} busy={busy} save={value => void mutate(async () => {
          const id = await api!.saveOrder!(value); setOrderEditor(null); setSelected(id);
        }, "Order saved.")} />
      </Modal>}
      {selectedOrder && !orderEditor && <Modal title={selectedOrder.id} close={close} busy={busy}>
        <div className="workspace-order-detail">
          <div className="workspace-detail-title"><h3>{selectedOrder.service}</h3><Badge status={selectedOrder.status} /></div>
          <dl><div><dt>Customer</dt><dd>{selectedOrder.customer}</dd></div><div><dt>Quantity</dt><dd>{selectedOrder.quantity}</dd></div><div><dt>Due date</dt><dd>{displayDate(selectedOrder.dueDate)}</dd></div><div><dt>Priority</dt><dd>{selectedOrder.priority}</dd></div></dl>
          <p>{selectedOrder.notes || "No job instructions."}</p>
          <div className="workspace-finance"><div><span>Total</span><strong>{cash(selectedOrder.total)}</strong></div><div><span>Paid</span><strong>{cash(selectedOrder.paid)}</strong></div><div><span>Balance</span><strong>{cash(outstanding(selectedOrder) / 100)}</strong></div></div>
          {error && <div className="pos-banner pos-error">{error}</div>}
          {!selectedOrder.pos && selectedOrder.status !== "Cancelled" && outstanding(selectedOrder) > 0 && <form className="workspace-payment" onSubmit={event => { event.preventDefault(); void mutate(async () => { await api!.recordOrderPayment!({ id: selectedOrder.id, amount: cents(payment), paymentId:paymentId.current }); setPayment(""); paymentId.current=crypto.randomUUID(); }, "Payment recorded."); }}>
            <label className="pos-field">Record payment (LKR)<input type="number" min=".01" step=".01" max={outstanding(selectedOrder) / 100} required value={payment} disabled={busy} onChange={event => { setPayment(event.target.value); paymentId.current=crypto.randomUUID(); }} /></label>
            <button className="pos-primary" disabled={busy || !Number.isFinite(cents(payment)) || cents(payment) <= 0 || cents(payment) > outstanding(selectedOrder)}>Record payment</button>
          </form>}
          <div className="workspace-actions">
            {!selectedOrder.pos && ["Draft","Awaiting Operator Approval"].includes(selectedOrder.status) && <button className="pos-secondary" disabled={busy} onClick={() => editOrder(selectedOrder)}><Edit3 size={16} /> Edit</button>}
            {selectedOrder.status === "Draft" && <button className="pos-primary" disabled={busy} onClick={() => orderAction(selectedOrder.id,"review")}>Submit for review</button>}
            {(selectedOrder.status === "Awaiting Operator Approval" || (selectedOrder.status === "Queued" && !data.jobs.some(job => job.orderId === selectedOrder.id))) && <button className="pos-primary" disabled={busy} onClick={() => orderAction(selectedOrder.id,"queue")}>Approve & queue</button>}
            {["Draft","Awaiting Operator Approval","Queued"].includes(selectedOrder.status) && selectedOrder.paid === 0 && !selectedOrder.pos && <button className="pos-secondary" disabled={busy} onClick={() => orderAction(selectedOrder.id,"cancel")}>Cancel order</button>}
            {data.jobs.some(job => job.orderId === selectedOrder.id) && <button className="pos-secondary" onClick={() => navigate("Print queue")}><Printer size={16} /> Print queue</button>}
          </div>
        </div>
      </Modal>}
      {selectedCustomer && !customerEditor && <Modal title={selectedCustomer.name} busy={busy} close={close}>
        <div className="workspace-order-detail">
          <dl><div><dt>Phone</dt><dd>{selectedCustomer.phone || "—"}</dd></div><div><dt>Email</dt><dd>{selectedCustomer.email || "—"}</dd></div></dl>
          <p>{selectedCustomer.address}</p><p>{selectedCustomer.notes}</p>
          <div className="workspace-actions">
            <button className="pos-secondary" onClick={() => setCustomerEditor(selectedCustomer)}><Edit3 size={15} /> Edit customer</button>
            <button className="pos-primary" onClick={() => { setProfile(null); setOrderEditor({ ...blankOrder, customerId:selectedCustomer.id, customer:selectedCustomer.name }); }}><Plus size={15} /> New order</button>
          </div>
          <h3>Order history</h3>
          {customerOrders(selectedCustomer, data.orders, data.customers).map(order => <button key={order.id} className="workspace-customer" onClick={() => { setProfile(null); setSelected(order.id); }}><span><strong>{order.service}</strong><small>{order.id}</small></span><span className="workspace-customer-summary"><b>{cash(order.total)}</b><Badge status={order.status} /></span><ArrowRight size={16} /></button>)}
          {!customerOrders(selectedCustomer, data.orders, data.customers).length && <p>No recorded orders yet.</p>}
        </div>
      </Modal>}
      {jobEditor && <Modal title={jobEditor.label} busy={busy} close={close}>
        <form className="pos-form workspace-form" onSubmit={event => {
          event.preventDefault();
          void mutate(async () => { await api!.jobAction!({ id: jobEditor.job.id, status: jobEditor.status, notes: jobNotes }); setJobEditor(null); }, "Production status updated.");
        }}>
          <p>{jobEditor.job.service} · {jobEditor.job.customer}</p>
          {error && <div className="pos-banner pos-error">{error}</div>}
          <label>Production notes<textarea rows={4} maxLength={1000} value={jobNotes} onChange={event => setJobNotes(event.target.value)} placeholder="Optional operator notes" /></label>
          <p className="workspace-muted">Records the production status locally.</p>
          <div className="pos-modal-actions"><button className="pos-primary" disabled={busy}>{jobEditor.label}</button></div>
        </form>
      </Modal>}
    </main>
  );
}
