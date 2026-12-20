import { useEffect, useState } from "react";
import {
  Calculator,
  FileText,
  Plus,
  Save,
  Download,
  ArrowRight,
} from "lucide-react";
import {
  documentTotals,
  emptyBusiness,
  moneyCents,
  printEstimate,
  type BusinessCommand,
  type BusinessDocument,
  type BusinessState,
} from "../../../electron/business-domain.mjs";
import { businessCommand, readBusiness, lkr, today } from "./storage";
import { DocumentArtwork, businessPdf } from "./DocumentArtwork";
import { downloadFile } from "../design/files";
import "./business.css";
const fresh = () => ({
  id: "",
  type: "Quotation" as "Quotation" | "Invoice",
  customer: "",
  contact: "",
  date: today(),
  validUntil: today(),
  notes: "",
  discount: "0",
  lines: [{ description: "", quantity: 1, price: "0" }],
});
export default function BusinessDesk({
  notify,
  initialTab = "Calculator",
}: {
  notify: (text: string) => void;
  initialTab?: string;
}) {
  const [state, setState] = useState<BusinessState>(emptyBusiness),
    [tab, setTab] = useState(initialTab),
    [draft, setDraft] = useState(fresh),
    [selected, setSelected] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [profile, setProfile] = useState(state.profile),
    [payment, setPayment] = useState({
      amount: "",
      method: "Cash",
      date: today(),
      reference: "",
    });
  const [cost, setCost] = useState({
    quantity: 100,
    perSheet: 4,
    sides: 1,
    wastePercent: 5,
    marginPercent: 30,
    paper: "35",
    ink: "8",
    design: "500",
    finishing: "0",
    labour: "300",
  });
  useEffect(() => {
    let alive = true;
    const load = () =>
      void readBusiness()
        .then((s) => {
          if (alive) {
            setState(s);
            setProfile(s.profile);
            const requested = sessionStorage.getItem("printflow-open-document");
            if (requested) {
              const d = s.documents.find((d) => d.id === requested);
              if (d) {
                setSelected(d.id);
                if (d.status === "Draft") edit(d);
                else setTab("Documents");
              }
              sessionStorage.removeItem("printflow-open-document");
            }
          }
        })
        .catch((e) => setError(String(e.message)));
    load();
    window.addEventListener("printflow-business-updated", load);
    return () => {
      alive = false;
      window.removeEventListener("printflow-business-updated", load);
    };
  }, []);
  async function run(command: BusinessCommand) {
    setBusy(true);
    setError("");
    try {
      const s = await businessCommand(command);
      setState(s);
      return s;
    } catch (e) {
      setError(String((e as Error).message));
      return null;
    } finally {
      setBusy(false);
    }
  }
  let estimate: ReturnType<typeof printEstimate> | null = null,
    costError = "";
  try {
    estimate = printEstimate({
      ...cost,
      paperCents: moneyCents(cost.paper),
      inkCents: moneyCents(cost.ink),
      designCents: moneyCents(cost.design),
      finishingCents: moneyCents(cost.finishing),
      labourCents: moneyCents(cost.labour),
    });
  } catch (e) {
    costError = String((e as Error).message);
  }
  const doc = state.documents.find((d) => d.id === selected),
    totals = doc ? documentTotals(doc) : null;
  function edit(d: BusinessDocument) {
    setDraft({
      id: d.id,
      type: d.type,
      customer: d.customer,
      contact: d.contact,
      date: d.date,
      validUntil: d.validUntil,
      notes: d.notes,
      discount: String(d.discountCents / 100),
      lines: d.lines.map((l) => ({
        description: l.description,
        quantity: l.quantity,
        price: String(l.unitCents / 100),
      })),
    });
    setTab("Documents");
  }
  async function save() {
    try {
      const s = await run({
        op: "saveDocument",
        payload: {
          ...draft,
          id: draft.id || undefined,
          discountCents: moneyCents(draft.discount),
          lines: draft.lines.map((l) => ({
            description: l.description,
            quantity: l.quantity,
            unitCents: moneyCents(l.price),
          })),
        },
      });
      if (s) {
        setSelected(s.documents[0].id);
        edit(s.documents[0]);
        notify("Document saved with a unique number.");
      }
    } catch (e) {
      setError(String((e as Error).message));
    }
  }
  async function pdf() {
    if (!doc) return;
    setBusy(true);
    try {
      const bytes = await businessPdf(doc, state.profile);
      downloadFile(
        new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
        `${doc.number}.pdf`,
      );
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="business-desk">
      <header className="business-hero">
        <div>
          <span>PRINTFLOW / BUSINESS DESK</span>
          <h1>
            Price with confidence.
            <br />
            <em>Present with pride.</em>
          </h1>
          <p>
            Know your costs. Prepare professional quotations. Keep every payment
            clear.
          </p>
        </div>
        <div className="business-hero-icon">
          <Calculator size={46} />
          <small>LKR · LOCAL WORKSPACE</small>
        </div>
      </header>
      <nav className="business-tabs">
        {["Calculator", "Documents", "Business details"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
      {error && (
        <p role="alert" className="business-error">
          {error}
        </p>
      )}
      {tab === "Calculator" && (
        <div className="business-two">
          <section className="business-panel">
            <h2>
              <Calculator size={20} /> Print cost calculator
            </h2>
            <p>
              Ink cost is per printed sheet-side. Finishing, design and labour
              are totals for this job. Margin is profit as a percentage of
              selling price.
            </p>
            <div className="business-form-grid">
              {[
                ["quantity", "Finished copies"],
                ["perSheet", "Copies per sheet"],
                ["sides", "Printed sides (1 or 2)"],
                ["wastePercent", "Paper wastage %"],
                ["marginPercent", "Target profit margin %"],
              ].map(([k, label]) => (
                <label key={k}>
                  {label}
                  <input
                    aria-label={label}
                    type="number"
                    min="0"
                    max={k === "marginPercent" ? 95 : 1000000}
                    value={cost[k as "quantity"]}
                    onChange={(e) => setCost({ ...cost, [k]: +e.target.value })}
                  />
                </label>
              ))}
              {[
                ["paper", "Paper / sheet · LKR"],
                ["ink", "Ink / sheet-side · LKR"],
                ["design", "Design charge · LKR"],
                ["finishing", "Finishing total · LKR"],
                ["labour", "Labour / overhead total · LKR"],
              ].map(([k, label]) => (
                <label key={k}>
                  {label}
                  <input
                    aria-label={label}
                    inputMode="decimal"
                    value={cost[k as "paper"]}
                    onChange={(e) => setCost({ ...cost, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            {costError && <p className="business-error">{costError}</p>}
          </section>
          <section className="business-panel estimate-result">
            <span>YOUR JOB, CLEARLY PRICED</span>
            <h2>{estimate ? lkr(estimate.sell) : "—"}</h2>
            <p>Suggested selling price · estimate only</p>
            <div className="business-metrics">
              {estimate &&
                [
                  ["Sheets incl. wastage", estimate.sheets],
                  ["Production cost", lkr(estimate.cost)],
                  ["Estimated profit", lkr(estimate.profit)],
                  ["Rounded unit price", lkr(estimate.unit)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
            </div>
            <button
              className="business-primary"
              disabled={!estimate}
              onClick={() => {
                if (estimate) {
                  setDraft({
                    ...fresh(),
                    lines: [
                      {
                        description: `Printing job · ${cost.quantity} copies · ${cost.sides} side(s)`,
                        quantity: 1,
                        price: (estimate.sell / 100).toFixed(2),
                      },
                    ],
                  });
                  setSelected("");
                  setTab("Documents");
                }
              }}
            >
              Use this price in a quotation <ArrowRight size={16} />
            </button>
            <small>
              Supplier costs, tax treatment and actual wastage remain your
              responsibility. This calculator does not add taxes automatically.
            </small>
          </section>
        </div>
      )}
      {tab === "Business details" && (
        <section className="business-panel">
          <h2>Your business identity</h2>
          <p>
            These details appear on quotations and invoices. Operator is an
            entered local name, not an authenticated user identity.
          </p>
          <div className="business-form-grid">
            {Object.entries(profile).map(([k, v]) => (
              <label key={k}>
                {k}
                <input
                  aria-label={`Business ${k}`}
                  maxLength={
                    k === "address"
                      ? 180
                      : k === "studio"
                        ? 50
                        : k === "phone"
                          ? 80
                          : 100
                  }
                  value={v}
                  onChange={(e) =>
                    setProfile({ ...profile, [k]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
          <button
            className="business-primary"
            disabled={busy}
            onClick={() => void run({ op: "profile", payload: { ...profile } })}
          >
            <Save size={16} /> Save business details
          </button>
        </section>
      )}
      {tab === "Documents" && (
        <>
          <div className="business-two">
            <section className="business-panel">
              <header className="business-panel-heading">
                <h2>
                  <FileText size={20} />{" "}
                  {draft.id ? "Edit draft" : "New document"}
                </h2>
                <button
                  onClick={() => {
                    setDraft(fresh());
                    setSelected("");
                  }}
                >
                  <Plus size={15} /> New
                </button>
              </header>
              <div className="business-form-grid">
                <label>
                  Document type
                  <select
                    aria-label="Document type"
                    value={draft.type}
                    disabled={!!draft.id}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        type: e.target.value as "Quotation" | "Invoice",
                      })
                    }
                  >
                    <option>Quotation</option>
                    <option>Invoice</option>
                  </select>
                </label>
                <label>
                  Customer
                  <input
                    aria-label="Document customer"
                    maxLength={160}
                    value={draft.customer}
                    onChange={(e) =>
                      setDraft({ ...draft, customer: e.target.value })
                    }
                  />
                </label>
                <label>
                  Contact
                  <input
                    maxLength={180}
                    value={draft.contact}
                    onChange={(e) =>
                      setDraft({ ...draft, contact: e.target.value })
                    }
                  />
                </label>
                <label>
                  Document date
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) =>
                      setDraft({ ...draft, date: e.target.value })
                    }
                  />
                </label>
                <label>
                  {draft.type === "Quotation" ? "Valid until" : "Due date"}
                  <input
                    type="date"
                    value={draft.validUntil}
                    onChange={(e) =>
                      setDraft({ ...draft, validUntil: e.target.value })
                    }
                  />
                </label>
                <label>
                  Discount · LKR
                  <input
                    aria-label="Document discount"
                    value={draft.discount}
                    onChange={(e) =>
                      setDraft({ ...draft, discount: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="business-line-heading">
                <strong>Items</strong>
                <small>Quantity × unit price</small>
              </div>
              {draft.lines.map((l, i) => (
                <div className="business-line" key={i}>
                  <input
                    aria-label={`Item ${i + 1} description`}
                    placeholder="Description"
                    maxLength={120}
                    value={l.description}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        lines: draft.lines.map((r, j) =>
                          j === i ? { ...r, description: e.target.value } : r,
                        ),
                      })
                    }
                  />
                  <input
                    aria-label={`Item ${i + 1} quantity`}
                    type="number"
                    min="1"
                    value={l.quantity}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        lines: draft.lines.map((r, j) =>
                          j === i ? { ...r, quantity: +e.target.value } : r,
                        ),
                      })
                    }
                  />
                  <input
                    aria-label={`Item ${i + 1} price`}
                    inputMode="decimal"
                    placeholder="LKR"
                    value={l.price}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        lines: draft.lines.map((r, j) =>
                          j === i ? { ...r, price: e.target.value } : r,
                        ),
                      })
                    }
                  />
                  <button
                    aria-label={`Remove item ${i + 1}`}
                    disabled={draft.lines.length === 1}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        lines: draft.lines.filter((_, j) => j !== i),
                      })
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                disabled={draft.lines.length >= 100}
                onClick={() =>
                  setDraft({
                    ...draft,
                    lines: [
                      ...draft.lines,
                      { description: "", quantity: 1, price: "0" },
                    ],
                  })
                }
              >
                <Plus size={15} /> Add item
              </button>
              <label>
                Terms / notes
                <textarea
                  maxLength={260}
                  value={draft.notes}
                  onChange={(e) =>
                    setDraft({ ...draft, notes: e.target.value })
                  }
                />
              </label>
              <button
                className="business-primary"
                disabled={busy}
                onClick={() => void save()}
              >
                <Save size={16} /> Save & preview document
              </button>
            </section>
            <section className="business-panel">
              <h2>Document preview</h2>
              {doc ? (
                <>
                  <div className="business-document-paper">
                    {Array.from(
                      { length: Math.ceil(doc.lines.length / 10) },
                      (_, i) => (
                        <DocumentArtwork
                          key={i}
                          doc={doc}
                          profile={state.profile}
                          page={i}
                        />
                      ),
                    )}
                  </div>
                  <div className="business-actions">
                    {doc.status !== "Cancelled" && (
                      <button
                        onClick={() => {
                          sessionStorage.setItem(
                            "printflow-job-source",
                            doc.id,
                          );
                          location.hash = "#jobs";
                        }}
                      >
                        Create job from this document
                      </button>
                    )}
                    <button disabled={busy} onClick={() => void pdf()}>
                      <Download size={16} /> Export branded PDF
                    </button>
                    {doc.status === "Draft" && (
                      <button
                        onClick={() =>
                          void run({
                            op: "documentStatus",
                            payload: { id: doc.id, status: "Issued" },
                          })
                        }
                      >
                        Mark issued
                      </button>
                    )}
                    {doc.type === "Quotation" && doc.status !== "Cancelled" && (
                      <button
                        onClick={() =>
                          void run({
                            op: "convertQuotation",
                            payload: { id: doc.id },
                          }).then((s) => {
                            if (s) setSelected(s.documents[0].id);
                          })
                        }
                      >
                        Convert to invoice
                      </button>
                    )}
                    {doc.status !== "Cancelled" && (
                      <button
                        onClick={() =>
                          void run({
                            op: "documentStatus",
                            payload: { id: doc.id, status: "Cancelled" },
                          })
                        }
                      >
                        Cancel document
                      </button>
                    )}
                  </div>
                  <p>
                    {totals &&
                      `Total ${lkr(totals.total)} · Paid ${lkr(totals.paid)} · Balance ${lkr(totals.balance)}`}
                  </p>
                  {doc.type === "Invoice" && doc.status !== "Cancelled" && (
                    <div className="business-payment">
                      <h3>Advance / balance payment</h3>
                      <div className="business-form-grid">
                        <label>
                          Payment amount · LKR
                          <input
                            aria-label="Invoice payment amount"
                            value={payment.amount}
                            onChange={(e) =>
                              setPayment({ ...payment, amount: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          Method
                          <select
                            value={payment.method}
                            onChange={(e) =>
                              setPayment({ ...payment, method: e.target.value })
                            }
                          >
                            <option>Cash</option>
                            <option>Card</option>
                            <option>Bank</option>
                          </select>
                        </label>
                        <label>
                          Date
                          <input
                            type="date"
                            value={payment.date}
                            onChange={(e) =>
                              setPayment({ ...payment, date: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          Reference
                          <input
                            maxLength={160}
                            value={payment.reference}
                            onChange={(e) =>
                              setPayment({
                                ...payment,
                                reference: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <button
                        disabled={busy}
                        onClick={() => {
                          try {
                            void run({
                              op: "payment",
                              payload: {
                                id: doc.id,
                                cents: moneyCents(payment.amount),
                                date: payment.date,
                                method: payment.method,
                                reference: payment.reference,
                              },
                            }).then((s) => {
                              if (s) setPayment({ ...payment, amount: "" });
                            });
                          } catch (e) {
                            setError(String((e as Error).message));
                          }
                        }}
                      >
                        Record payment
                      </button>
                      {doc.payments.map((p) => (
                        <p key={p.id}>
                          {p.date} · {p.method} · {lkr(p.cents)} · {p.reference}
                        </p>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="business-empty">
                  Save a quotation or invoice to see its print-ready preview.
                </div>
              )}
            </section>
          </div>
          <section className="business-panel">
            <h2>Saved quotations & invoices</h2>
            <div className="business-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Total</th>
                    <th>Balance</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {state.documents.map((d) => (
                    <tr key={d.id}>
                      <td>{d.number}</td>
                      <td>{d.customer}</td>
                      <td>{d.status}</td>
                      <td>{lkr(documentTotals(d).total)}</td>
                      <td>
                        {d.type === "Invoice"
                          ? lkr(documentTotals(d).balance)
                          : "—"}
                      </td>
                      <td>
                        <button onClick={() => setSelected(d.id)}>
                          Preview
                        </button>
                        {d.status === "Draft" && (
                          <button onClick={() => edit(d)}>Edit</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!state.documents.length && (
              <p>
                No documents yet. Start with the calculator or create a document
                above.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
