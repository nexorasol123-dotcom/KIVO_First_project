import { useState } from "react";
import { Wallet, Search, Star } from "lucide-react";
import { businessCommand, lkr } from "./storage";
import { useBusiness } from "./useBusiness";
import "./business.css";
export default function ChequeRegister() {
  const { state, error } = useBusiness();
  const [search, setSearch] = useState(""),
    [selected, setSelected] = useState(""),
    [operator, setOperator] = useState(""),
    [reason, setReason] = useState(""),
    [issue, setIssue] = useState(""),
    [favourite, setFavourite] = useState("");
  const record = state.cheques.find((c) => c.id === selected);
  async function status(value: string) {
    try {
      await businessCommand({
        op: "chequeStatus",
        payload: { id: selected, status: value, operator, reason },
      });
      setReason("");
      setIssue("");
    } catch (e) {
      setIssue(String((e as Error).message));
    }
  }
  return (
    <div className="business-desk">
      <header className="business-hero">
        <div>
          <span>PRINTFLOW / CHEQUE REGISTER</span>
          <h1>
            A clear record.
            <br />
            <em>Every leaf accounted for.</em>
          </h1>
          <p>
            Duplicate checks, entered operator names and preparation history in
            one place.
          </p>
        </div>
        <Wallet size={48} />
      </header>
      <div className="business-actions">
        <a href="#cheques">← Prepare a cheque</a>
        <a href="#backup">Backup this workspace →</a>
      </div>
      {(error || issue) && (
        <p role="alert" className="business-error">
          {error || issue}
        </p>
      )}
      <div className="backup-summary">
        {["Draft", "Issued", "Cancelled"].map((status) => (
          <div key={status}>
            <strong>
              {state.cheques.filter((c) => c.status === status).length}
            </strong>
            <small>{status}</small>
          </div>
        ))}
      </div>
      <div className="business-two">
        <section className="business-panel">
          <h2>
            <Search size={18} /> Cheque register
          </h2>
          <input
            aria-label="Search cheque register"
            placeholder="Cheque number, payee, bank or account"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="business-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cheque / Bank</th>
                  <th>Payee</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.cheques
                  .filter((c) =>
                    `${c.number} ${c.bank} ${c.account} ${c.payee}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.number}</strong>
                        <br />
                        {c.bank}
                        <br />
                        <small>{c.account}</small>
                      </td>
                      <td>
                        {c.payee}
                        <br />
                        <small>{c.date}</small>
                      </td>
                      <td>{lkr(c.cents)}</td>
                      <td>{c.status}</td>
                      <td>
                        <button
                          onClick={() => {
                            setSelected(c.id);
                            setOperator(state.profile.operator);
                            setReason("");
                          }}
                        >
                          History
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {!state.cheques.length && (
            <div className="business-empty">
              Your first prepared cheque PDF will create its register entry.
              Nothing has been issued automatically.
            </div>
          )}
        </section>
        <section className="business-panel">
          <h2>History & status</h2>
          {record ? (
            <>
              {record.status !== "Cancelled" && (
                <a
                  href="#cheques"
                  onClick={() =>
                    sessionStorage.setItem("printflow-reprint-id", record.id)
                  }
                >
                  Prepare another copy of this cheque →
                </a>
              )}
              <p>
                <strong>
                  {record.number} · {record.payee}
                </strong>
                <br />
                {record.bank} / {record.account} · {lkr(record.cents)}
              </p>
              {record.events.map((e) => (
                <div className="business-history" key={e.id}>
                  <strong>{e.kind}</strong>
                  <p>
                    {new Date(e.at).toLocaleString()} · {e.operator}
                  </p>
                  <p>{e.reason}</p>
                </div>
              ))}
              <small>
                Names are entered by the operator. Preparation history does not
                prove that a printer produced a physical cheque.
              </small>
              {record.status !== "Cancelled" && (
                <>
                  <label>
                    Operator
                    <input
                      aria-label="Register status operator"
                      maxLength={100}
                      value={operator}
                      onChange={(e) => setOperator(e.target.value)}
                    />
                  </label>
                  <label>
                    Reason / confirmation
                    <textarea
                      aria-label="Register status reason"
                      maxLength={400}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <div className="business-actions">
                    {record.status === "Draft" && (
                      <button
                        className="business-primary"
                        onClick={() => void status("Issued")}
                      >
                        Confirm cheque issued
                      </button>
                    )}
                    <button onClick={() => void status("Cancelled")}>
                      Cancel cheque number
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="business-empty">
              Choose History beside a cheque to review events or update its
              status.
            </div>
          )}
        </section>
      </div>
      <section className="business-panel">
        <h2>
          <Star size={18} /> Payee favourites
        </h2>
        <div className="business-actions">
          <input
            aria-label="New favourite payee"
            maxLength={150}
            placeholder="Payee name"
            value={favourite}
            onChange={(e) => setFavourite(e.target.value)}
          />
          <button
            onClick={() =>
              void businessCommand({
                op: "favourite",
                payload: { payee: favourite },
              })
                .then(() => setFavourite(""))
                .catch((e) => setIssue(e.message))
            }
          >
            Add favourite
          </button>
        </div>
        {state.payees.map((p) => (
          <div key={p} className="business-panel-heading">
            <span>{p}</span>
            <button
              onClick={() =>
                void businessCommand({
                  op: "favourite",
                  payload: { payee: p, remove: true },
                }).catch((e) => setIssue(e.message))
              }
            >
              Remove
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
