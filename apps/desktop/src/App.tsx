import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  Calculator,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CircleX,
  ClipboardList,
  Clock3,
  CreditCard,
  FileStack,
  FileText,
  FileCheck2,
  FolderOpen,
  LayoutDashboard,
  Layers3,
  LoaderCircle,
  MessageCircle,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  Users,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import {
  demoSnapshot,
  empty,
  metrics,
  money,
  type Order,
  type Snapshot,
} from "./model";
import { usePreferences } from "./store";
import { Appearance, palettes } from "./components/Appearance";
import { DashboardExperience } from "./components/DashboardExperience";
import { JobDeadlineAlerts } from "./features/jobs/JobDeadlineAlerts";
import { Button, EmptyState } from "./components/ui";
import LabelStudio from "./components/LabelStudio";
import NumberingStudio from "./components/NumberingStudio";
const CertificateStudio = lazy(
  () => import("./features/certificates/CertificateStudio"),
);

const DesignStudio = lazy(() => import("./features/design/DesignStudio"));
const ChequeStudio = lazy(() => import("./features/cheques/ChequeStudio"));
const BusinessDesk = lazy(() => import("./features/business/BusinessDesk"));
const ChequeRegister = lazy(() => import("./features/business/ChequeRegister"));
const BackupCentre = lazy(() => import("./features/business/BackupCentre"));
const ReportsCentre = lazy(() => import("./features/reports/ReportsCentre"));
const SettingsCentre = lazy(() => import("./features/settings/SettingsCentre"));
const JobWorkspace = lazy(() => import("./features/jobs/JobWorkspace"));
const routes: Record<string, string> = {
  "#numbering": "Numbering Studio",
  "#labels": "Label Studio",
  "#certificates": "Certificate Studio",
  "#promotions": "Promotion & Discount Studio",
  "#calendars": "Calendar Design Studio",
  "#cheques": "Cheque Studio",
  "#business": "Print Cost & Billing",
  "#quotations": "Quotations",
  "#payments": "Payments",
  "#cheque-register": "Cheque Register",
  "#backup": "Backup & Restore",
  "#jobs": "Job Workspace",
  "#settings": "Settings",
  "#reports": "Reports",
};
const navigation = [
  {
    label: "WORKSPACE",
    items: [
      ["Dashboard", LayoutDashboard],
      ["Orders", ClipboardList],
      ["Job Workspace", FileCheck2],
      ["Print queue", Printer],
      ["Customers", Users],
    ],
  },
  {
    label: "DESIGN & CREATE",
    items: [
      ["Numbering Studio", FileStack],
      ["Certificate Studio", ShieldCheck],
      ["Promotion & Discount Studio", Sparkles],
      ["Calendar Design Studio", CalendarDays],
      ["Cheque Studio", Wallet],
      ["Label Studio", Layers3],
      ["Ticket Studio", CreditCard],
      ["ID Card Studio", Users],
      ["Document Printing", FileText],
      ["Design Studio", Sparkles],
      ["Template Library", FolderOpen],
      ["Data Merge", FileStack],
    ],
  },
  {
    label: "BUSINESS",
    items: [
      ["AI Assistant", Sparkles],
      ["Customer Chats", MessageCircle],
      ["Quotations", FileText],
      ["Print Cost & Billing", Calculator],
      ["Cheque Register", Wallet],
      ["Backup & Restore", ShieldCheck],
      ["Payments", Wallet],
      ["Reports", Activity],
      ["Settings", Settings],
    ],
  },
] as const;

export default function App() {
  const [page, setPage] = useState(
    window.location.hash.startsWith("#jobs/")
      ? "Job Workspace"
      : routes[window.location.hash] || "Dashboard",
  );
  const [studioVisited, setStudioVisited] = useState(
    window.location.hash === "#certificates",
  );
  useEffect(() => {
    document.title = `${page} · PrintFlow AI | Kivo Technologies`;
  }, [page]);
  useEffect(() => {
    const sync = () => {
      setPage(
        window.location.hash.startsWith("#jobs/")
          ? "Job Workspace"
          : routes[window.location.hash] || "Dashboard",
      );
      if (window.location.hash === "#certificates") setStudioVisited(true);
      setSearch("");
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const {
    dark,
    collapsed,
    toggleSidebar,
    toggleTheme,
    palette,
    readable,
    motion,
  } = usePreferences();
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.palette = palettes.some((p) => p.id === palette)
      ? palette
      : "violet";
    root.dataset.readable = String(readable !== false);
    root.dataset.motion = String(motion !== false);
  }, [palette, readable, motion]);
  const [data, setData] = useState<Snapshot>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [demo, setDemo] = useState(false);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const [status, setStatus] = useState("All orders");
  const [selected, setSelected] = useState<Order | null>(null);
  const [notice, setNotice] = useState("");
  const [help, setHelp] = useState(false);
  const [now, setNow] = useState(new Date());
  const searchRef = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(
        window.printflow
          ? await window.printflow.readDashboard()
          : demo
            ? demoSnapshot()
            : empty,
      );
      setNow(new Date());
    } catch {
      setError("Could not read the local database. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, [demo]);
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 30000);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape") {
        setSelected(null);
        setHelp(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  const m = metrics(data, now);
  const filtered = data.orders
    .filter(
      (o) =>
        `${o.id} ${o.customer} ${o.service}`
          .toLowerCase()
          .includes(search.toLowerCase()) &&
        (status === "All orders" || o.status === status) &&
        (period === "all" ||
          new Date(o.createdAt).toDateString() === now.toDateString()),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const popular = Object.entries(
    data.orders.reduce<Record<string, number>>((acc, o) => {
      acc[o.service] = (acc[o.service] || 0) + 1;
      return acc;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  function exportCsv() {
    const cell = (v: string | number) => {
      const value = String(v);
      return `"${(/^[\s]*[=+@-]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;
    };
    const csv = [
      ["Order", "Customer", "Service", "Quantity", "Total LKR", "Status"],
      ...filtered.map((o) => [
        o.id,
        o.customer,
        o.service,
        o.quantity,
        o.total,
        o.status,
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `printflow-orders-${now.toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Filtered orders exported as CSV.");
  }
  const coming = (name: string) => {
    if (name === "Dashboard" || Object.values(routes).includes(name)) {
      setSearch("");
      if (name === "Certificate Studio") setStudioVisited(true);
      window.location.hash =
        Object.entries(routes).find(([, value]) => value === name)?.[0] ||
        "#dashboard";
      setPage(name);
      window.scrollTo({ top: 0 });
    } else setNotice(`${name} is planned for the next development phase.`);
  };
  return (
    <div className={`app ${collapsed ? "is-collapsed" : ""}`}>
      <aside className="sidebar">
        <a
          className="brand"
          href="#dashboard"
          aria-label="PrintFlow AI dashboard"
        >
          <span className="brand-mark">
            <Layers3 size={25} />
          </span>
          <span className="brand-text">
            PrintFlow<span className="ai-tag">AI</span>
            <small>BY KIVO TECHNOLOGIES</small>
          </span>
        </a>
        <div className="workspace">
          <span className="workspace-icon">P</span>
          <span>
            Print shop workspace<small>Local workspace</small>
          </span>
          <ChevronDown size={14} />
        </div>
        <nav aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.items.map(([name, Icon]) => (
                <button
                  key={name}
                  className={`nav-item ${name === page ? "active" : ""}`}
                  onClick={() => coming(name)}
                  title={name}
                  aria-current={name === page ? "page" : undefined}
                >
                  <Icon size={17} />
                  <span>{name}</span>
                  {name === "Orders" && m.pending > 0 && <b>{m.pending}</b>}
                  {name === "AI Assistant" && <i>AI</i>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="offline">
            <span className="dot" />
            <span>
              Offline-first. Always ready.
              <small>Your workspace stays on this device.</small>
            </span>
          </div>
          <button className="profile" onClick={() => setHelp(true)}>
            <span className="avatar">OP</span>
            <span>
              Shop operator<small>Local workspace</small>
            </span>
            <MoreHorizontal size={17} />
          </button>
        </div>
      </aside>
      <div className="main-wrap">
        <header className="topbar">
          <div className="top-left">
            <button
              className="icon-button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
            >
              <PanelLeftClose size={19} />
            </button>
            <span className="breadcrumb">
              Workspace <ChevronRight size={13} /> <b>{page}</b>
            </span>
          </div>
          <div className="top-actions">
            {page !== "Numbering Studio" && page !== "Label Studio" && (
              <label className="search">
                <Search size={16} />
                <input
                  ref={searchRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    page === "Certificate Studio"
                      ? "Search certificate templates..."
                      : page !== "Dashboard"
                        ? "Search studio templates..."
                        : "Search orders, customers..."
                  }
                  aria-label={
                    page === "Certificate Studio"
                      ? "Global certificate search"
                      : page !== "Dashboard"
                        ? "Global studio search"
                        : "Search orders and customers"
                  }
                />
                <kbd>Ctrl K</kbd>
              </label>
            )}
            <span className="local-badge">
              <span className="dot" />
              Local mode
            </span>
            <Appearance />
            <button
              className="icon-button"
              onClick={toggleTheme}
              aria-label={dark ? "Use light theme" : "Use dark theme"}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className="icon-button notification"
              onClick={() =>
                setNotice(
                  m.pending
                    ? `${m.pending} orders await operator approval. Review them in the orders table.`
                    : "You’re all caught up. No pending approvals.",
                )
              }
              aria-label="Notifications"
            >
              <Bell size={18} />
              {m.pending > 0 && <i />}
            </button>
            <span className="avatar small">OP</span>
          </div>
        </header>
        <div hidden={page !== "Dashboard"}>
          <main id="dashboard">
            <div className="page-heading">
              <div>
                <div className="eyebrow">YOUR WORKSPACE AT A GLANCE</div>
                <h1>
                  Dashboard<span className="heading-dot">.</span>
                </h1>
                <p>Welcome back. Let’s keep your print shop moving.</p>
              </div>
              <div className="heading-actions">
                <span className="date">
                  <CalendarDays size={15} />
                  {now.toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                <Button onClick={load} aria-label="Refresh dashboard">
                  <RefreshCw size={15} className={loading ? "spin" : ""} />
                  <span>Refresh</span>
                </Button>
              </div>
            </div>
            <DashboardExperience active={m.active} pending={m.pending} />
            <JobDeadlineAlerts />
            {!window.printflow && (
              <div className="preview-banner">
                <span>
                  <BookOpen size={16} />
                  <b>{demo ? "Demo workspace" : "Browser preview"}</b> ·{" "}
                  {demo
                    ? "Sample records — not real business data."
                    : "Open the desktop app to read your local SQLite records."}
                </span>
                <button onClick={() => setDemo(!demo)}>
                  {demo ? "Clear demo data" : "Explore demo data"}
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
            {error && (
              <div role="alert" className="error-banner">
                {error}
                <Button onClick={load}>Retry</Button>
              </div>
            )}
            <section
              className={`stats ${loading ? "loading" : ""}`}
              aria-label="Business metrics"
              aria-busy={loading}
            >
              {[
                {
                  label: "Today’s orders",
                  value: m.today,
                  icon: ClipboardList,
                  color: "blue",
                  foot: "Created today",
                },
                {
                  label: "Pending approvals",
                  value: m.pending,
                  icon: Clock3,
                  color: "amber",
                  foot: "Waiting for your review",
                },
                {
                  label: "Active print jobs",
                  value: m.active,
                  icon: Printer,
                  color: "purple",
                  foot: "Queued, printing or submitted",
                },
                {
                  label: "Completed orders",
                  value: m.completed,
                  icon: CheckCheck,
                  color: "green",
                  foot: "Across all orders",
                },
              ].map(({ label, value, icon: Icon, color, foot }) => (
                <article className="stat-card" key={label}>
                  <div className="stat-top">
                    <span>{label}</span>
                    <span className={`stat-icon ${color}`}>
                      <Icon size={18} />
                    </span>
                  </div>
                  <strong>
                    {loading ? "—" : String(value).padStart(2, "0")}
                  </strong>
                  <small>
                    <span className={`tiny-dot ${color}`} />
                    {foot}
                  </small>
                </article>
              ))}
            </section>
            <div className="analytics-grid">
              <section className="card revenue">
                <div className="card-heading">
                  <div>
                    <h2>Revenue overview</h2>
                    <p>A little perspective on your business.</p>
                  </div>
                  <span className="pill">
                    <CalendarDays size={13} />
                    Last 7 days
                  </span>
                </div>
                <div className="revenue-numbers">
                  <div>
                    <span>This month</span>
                    <strong>{money(m.monthlyRevenue)}</strong>
                  </div>
                  <div>
                    <span>Today’s revenue</span>
                    <strong>{money(m.dailyRevenue)}</strong>
                  </div>
                  <span className="revenue-source">
                    <span className="dot" />
                    Recorded payments
                  </span>
                </div>
                <div className="chart">
                  <div className="chart-labels">
                    {[1, 0.75, 0.5, 0.25, 0].map((n) => (
                      <span key={n}>
                        {Math.round(
                          (Math.max(1000, ...m.chart.map((v) => v.value)) * n) /
                            1000,
                        )}
                        k
                      </span>
                    ))}
                  </div>
                  <div className="chart-plot">
                    <div className="grid-lines">
                      {[0, 1, 2, 3, 4].map((n) => (
                        <i key={n} />
                      ))}
                    </div>
                    <div className="bars">
                      {m.chart.map((v, i) => (
                        <div className="bar-group" key={v.label}>
                          <div
                            className={`bar ${i === 6 ? "current" : ""}`}
                            style={{
                              height: `${v.value ? Math.max(3, (v.value / Math.max(1000, ...m.chart.map((d) => d.value))) * 100) : 0}%`,
                            }}
                            title={`${v.label}: ${money(v.value)}`}
                          >
                            <span>{money(v.value)}</span>
                          </div>
                          <small>{v.label}</small>
                        </div>
                      ))}
                    </div>
                    {!data.payments.length && (
                      <span className="chart-empty">
                        Your revenue story starts with your first payment.
                      </span>
                    )}
                  </div>
                </div>
                <div className="chart-footer">
                  <span>
                    <i />
                    Revenue in LKR
                  </span>
                  <small>Based on local payment records</small>
                </div>
              </section>
              <section className="card quick-actions">
                <div className="card-heading">
                  <div>
                    <h2>Quick access</h2>
                    <p>Make room for your next big idea.</p>
                  </div>
                  <span className="sparkle-box">
                    <Sparkles size={18} />
                  </span>
                </div>
                {[
                  [
                    "Numbering Studio",
                    "Bills, receipts & serial numbers",
                    FileStack,
                    "blue",
                  ],
                  [
                    "Certificate Studio",
                    "Personalize. Generate. Celebrate.",
                    ShieldCheck,
                    "purple",
                  ],
                  [
                    "Label Studio",
                    "Product labels & stickers",
                    Layers3,
                    "purple",
                  ],
                  [
                    "Template Library",
                    "A head start on every design",
                    FolderOpen,
                    "amber",
                  ],
                ].map(([name, desc, Icon, color]) => {
                  const ItemIcon = Icon as typeof FileStack;
                  return (
                    <button
                      key={String(name)}
                      className="quick-item"
                      onClick={() => coming(String(name))}
                    >
                      <span className={`quick-icon ${color}`}>
                        <ItemIcon size={19} />
                      </span>
                      <span>
                        <b>{String(name)}</b>
                        <small>{String(desc)}</small>
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  );
                })}
                <div className="approval-note">
                  <ShieldCheck size={17} />
                  <span>
                    Every great print starts with your approval.
                    <small>
                      Production printing always needs operator review.
                    </small>
                  </span>
                </div>
              </section>
            </div>
            <div className="operations-grid">
              <section className="card orders">
                <div className="card-heading">
                  <div>
                    <h2>
                      Recent orders{" "}
                      <span className="count">{data.orders.length}</span>
                    </h2>
                    <p>From the first brief to the final print.</p>
                  </div>
                  <Button onClick={exportCsv} disabled={!filtered.length}>
                    <ArrowDownToLine size={14} />
                    Export
                  </Button>
                </div>
                <div className="table-toolbar">
                  <div className="tabs">
                    {[
                      "All orders",
                      "Awaiting Operator Approval",
                      "Completed",
                    ].map((s) => (
                      <button
                        key={s}
                        className={status === s ? "selected" : ""}
                        onClick={() => setStatus(s)}
                      >
                        {s === "Awaiting Operator Approval"
                          ? "Needs approval"
                          : s}
                      </button>
                    ))}
                  </div>
                  <label className="period">
                    <CalendarDays size={13} />
                    <select
                      aria-label="Filter order date"
                      value={period}
                      onChange={(e) => setPeriod(e.target.value)}
                    >
                      <option value="all">All time</option>
                      <option value="today">Today</option>
                    </select>
                  </label>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>ORDER / CUSTOMER</th>
                        <th>SERVICE</th>
                        <th>AMOUNT</th>
                        <th>STATUS</th>
                        <th aria-label="Details" />
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.slice(0, 6).map((o) => (
                        <tr key={o.id}>
                          <td>
                            <button
                              className="order-link"
                              onClick={() => setSelected(o)}
                            >
                              {o.id}
                            </button>
                            <small>{o.customer}</small>
                          </td>
                          <td>
                            {o.service}
                            <small>{o.quantity.toLocaleString()} items</small>
                          </td>
                          <td className="amount">{money(o.total)}</td>
                          <td>
                            <span
                              className={`status status-${o.status.split(" ")[0].toLowerCase()}`}
                            >
                              <i />
                              {o.status === "Awaiting Operator Approval"
                                ? "Needs approval"
                                : o.status}
                            </span>
                          </td>
                          <td>
                            <button
                              className="icon-button"
                              onClick={() => setSelected(o)}
                              aria-label={`View ${o.id}`}
                            >
                              <ChevronRight size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!filtered.length && (
                  <EmptyState
                    icon={
                      loading ? (
                        <LoaderCircle className="spin" />
                      ) : (
                        <ClipboardList />
                      )
                    }
                    title={
                      loading
                        ? "Loading your workspace…"
                        : search || status !== "All orders"
                          ? "No matching orders"
                          : "A fresh start for your print shop"
                    }
                    text={
                      search || status !== "All orders"
                        ? "Try a different search or filter."
                        : "Orders will appear here when your order module is connected."
                    }
                  />
                )}
                <div className="table-footer">
                  <span>
                    Showing {Math.min(6, filtered.length)} of {filtered.length}{" "}
                    orders
                  </span>
                  <span className="table-hint">
                    Newest first <ChevronLeft size={13} />
                    <ChevronRight size={13} />
                  </span>
                </div>
                {filtered.length > 6 && (
                  <details className="all-orders">
                    <summary>
                      View all {filtered.length} matching orders
                    </summary>
                    {filtered.slice(6).map((o) => (
                      <button key={o.id} onClick={() => setSelected(o)}>
                        {o.id} · {o.customer}
                        <span>{o.status}</span>
                      </button>
                    ))}
                  </details>
                )}
              </section>
              <div className="right-stack">
                <section className="card system">
                  <div className="card-heading">
                    <h2>Workspace status</h2>
                    <span className="subtle-label">LOCAL</span>
                  </div>
                  <div className="system-row">
                    <span className="system-icon">
                      <Printer size={18} />
                    </span>
                    <span>
                      <b>Printers</b>
                      <small>No printer integration configured</small>
                    </span>
                    <span className="neutral-dot" />
                  </div>
                  <div className="system-row">
                    <span className="system-icon">
                      <Sparkles size={18} />
                    </span>
                    <span>
                      <b>AI assistant</b>
                      <small>Ollama connection not configured</small>
                    </span>
                    <span className="neutral-dot" />
                  </div>
                  <div className="local-info">
                    <WifiOff size={14} />
                    <span>Built to work offline. Your data stays local.</span>
                  </div>
                </section>
                <section className="card popular">
                  <div className="card-heading">
                    <h2>Popular services</h2>
                    <TrendingUp size={17} />
                  </div>
                  {popular.length ? (
                    popular.map(([name, count], i) => (
                      <div className="service" key={name}>
                        <div>
                          <span>{name}</span>
                          <b>{count} orders</b>
                        </div>
                        <div className="service-track">
                          <i
                            style={{
                              width: `${(count / Math.max(...popular.map((p) => p[1]))) * 100}%`,
                              opacity: 1 - i * 0.17,
                            }}
                          />
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="muted-empty">
                      Your most ordered services will appear here.
                    </p>
                  )}
                </section>
              </div>
            </div>
            <section className="card inquiries">
              <div className="card-heading">
                <div>
                  <h2>Recent customer inquiries</h2>
                  <p>A conversation is where every great order begins.</p>
                </div>
                <MessageCircle size={19} />
              </div>
              {data.inquiries.length ? (
                <div className="inquiry-list">
                  {data.inquiries.slice(0, 3).map((q) => (
                    <article key={q.id}>
                      <span className="avatar">
                        {q.customer
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                      <div>
                        <b>{q.customer}</b>
                        <p>{q.message}</p>
                        <small>
                          {new Date(q.createdAt).toLocaleDateString("en-GB")}
                        </small>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="inquiry-empty">
                  <MessageCircle size={18} />
                  No inquiries yet. Customer conversations will show up here.
                </div>
              )}
            </section>
            <footer className="page-footer">
              <span>
                <Layers3 size={14} />
                PrintFlow AI <i /> Design once. Print thousands.
              </span>
              <button onClick={() => setHelp(true)}>
                <CircleHelp size={14} />
                Workspace guide
              </button>
              <span>
                Crafted by <b>Kivo Technologies</b>
              </span>
            </footer>
          </main>
        </div>
        <main hidden={page !== "Numbering Studio"}>
          <NumberingStudio />
        </main>
        <main hidden={page !== "Label Studio"}>
          <LabelStudio />
        </main>
        {page === "Job Workspace" && (
          <Suspense
            fallback={<p className="empty-state">Opening Job Workspace…</p>}
          >
            <JobWorkspace notify={setNotice} />
          </Suspense>
        )}
        {["Print Cost & Billing", "Quotations", "Payments"].includes(page) && (
          <Suspense
            fallback={<p className="empty-state">Opening business desk…</p>}
          >
            <BusinessDesk
              key={page}
              initialTab={
                page === "Print Cost & Billing" ? "Calculator" : "Documents"
              }
              notify={setNotice}
            />
          </Suspense>
        )}
        {page === "Cheque Register" && (
          <Suspense
            fallback={<p className="empty-state">Opening cheque register…</p>}
          >
            <ChequeRegister />
          </Suspense>
        )}
        {page === "Reports" && <Suspense fallback={<p className="empty-state">Opening reports...</p>}><ReportsCentre/></Suspense>}
        {page === "Settings" && <Suspense fallback={<p className="empty-state">Opening settings...</p>}><SettingsCentre notify={setNotice}/></Suspense>}
        {page === "Backup & Restore" && (
          <Suspense
            fallback={<p className="empty-state">Opening backup centre…</p>}
          >
            <BackupCentre />
          </Suspense>
        )}
        {page === "Cheque Studio" && (
          <Suspense
            fallback={<p className="empty-state">Opening Cheque Studio…</p>}
          >
            <ChequeStudio notify={setNotice} />
          </Suspense>
        )}
        {page === "Promotion & Discount Studio" && (
          <Suspense
            fallback={<p className="empty-state">Opening Promotion Studio?</p>}
          >
            <DesignStudio
              key="promotion"
              kind="promotion"
              search={search}
              notify={setNotice}
            />
          </Suspense>
        )}
        {page === "Calendar Design Studio" && (
          <Suspense
            fallback={<p className="empty-state">Opening Calendar Studio?</p>}
          >
            <DesignStudio
              key="calendar"
              kind="calendar"
              search={search}
              notify={setNotice}
            />
          </Suspense>
        )}
        <div hidden={page !== "Certificate Studio"}>
          {studioVisited && (
            <Suspense
              fallback={
                <div className="empty-state" role="status">
                  <LoaderCircle className="spin" />
                  <strong>Opening Certificate Studio…</strong>
                </div>
              }
            >
              <CertificateStudio
                search={page === "Certificate Studio" ? search : ""}
                notify={setNotice}
              />
            </Suspense>
          )}
        </div>
      </div>
      {notice && (
        <div className="toast" role="status">
          <Check size={17} />
          {notice}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {(selected || help) && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setSelected(null);
            setHelp(false);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            onClick={(e) => e.stopPropagation()}
            ref={(el) => el?.focus()}
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.key === "Tab") {
                const buttons =
                  e.currentTarget.querySelectorAll<HTMLButtonElement>("button");
                if (buttons.length) {
                  e.preventDefault();
                  buttons[0].focus();
                }
              }
            }}
          >
            <button
              autoFocus
              className="icon-button modal-close"
              aria-label="Close dialog"
              onClick={() => {
                setSelected(null);
                setHelp(false);
              }}
            >
              <CircleX size={21} />
            </button>
            {selected ? (
              <>
                <span className="eyebrow">ORDER DETAILS</span>
                <h2 id="dialog-title">{selected.id}</h2>
                <dl>
                  {Object.entries({
                    Customer: selected.customer,
                    Service: selected.service,
                    Quantity: selected.quantity,
                    Amount: money(selected.total),
                    Status: selected.status,
                    Created: new Date(selected.createdAt).toLocaleString(),
                  }).map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="dialog-note">
                  Read-only dashboard view. Order editing and production
                  approval belong to the upcoming order module.
                </p>
              </>
            ) : (
              <>
                <span className="eyebrow">PRINTFLOW AI · FOUNDATION</span>
                <h2 id="dialog-title">Your workspace guide</h2>
                <p>
                  The workspace includes Numbering, Label, Certificate,
                  Promotion &amp; Discount, and Calendar Design studios. Open a
                  studio from the sidebar to prepare a design for export.
                </p>
                <p>
                  Use Ctrl+K to search orders. Filter by approval or date, open
                  an order to inspect its details, and export matching records
                  to CSV.
                </p>
                <p>
                  The desktop app reads SQLite records locally every 30 seconds.
                  The browser preview offers clearly labelled sample data. Theme
                  and sidebar preferences stay on this device.
                </p>
                <p>Close this dialog with Escape.</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
