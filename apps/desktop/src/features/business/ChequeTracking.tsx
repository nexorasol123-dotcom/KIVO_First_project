import { chequeKey } from "../../../electron/business-domain.mjs";
import { useState } from "react";
import { useBusiness } from "./useBusiness";
import { businessCommand, lkr } from "./storage";
import "./business.css";
export interface ChequeTrackingDetails {
  number: string;
  account: string;
  operator: string;
  reason: string;
}
export function ChequeTracking({
  bank,
  payee,
  onPayee,
  value,
  onChange,
}: {
  bank: string;
  payee: string;
  onPayee: (name: string) => void;
  value: ChequeTrackingDetails;
  onChange: (value: ChequeTrackingDetails) => void;
}) {
  const { state, error } = useBusiness();
  const [issue, setIssue] = useState("");
  const duplicate = state.cheques.find(
    (c) =>
      chequeKey(c) ===
      chequeKey({ bank, number: value.number, account: value.account }),
  );
  return (
    <details open className="cheque-tracking">
      <summary>Cheque register & payee favourites</summary>
      {error && <p role="alert">{error}</p>}
      {issue && <p role="alert">{issue}</p>}
      <label>
        Favourite payee
        <select
          aria-label="Favourite cheque payee"
          value=""
          onChange={(e) => onPayee(e.target.value)}
        >
          <option value="">Choose a saved payee…</option>
          {state.payees.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <button
        disabled={!payee.trim()}
        onClick={() =>
          void businessCommand({
            op: "favourite",
            payload: { payee, remove: state.payees.includes(payee) },
          }).catch((e) => setIssue(e.message))
        }
      >
        {state.payees.includes(payee)
          ? "Remove payee favourite"
          : "Save payee favourite"}
      </button>
      <label>
        Cheque number · from the printed leaf
        <input
          aria-label="Register cheque number"
          maxLength={20}
          value={value.number}
          onChange={(e) => onChange({ ...value, number: e.target.value })}
        />
      </label>
      <label>
        Account label · not the full account number
        <input
          aria-label="Register account label"
          maxLength={100}
          placeholder="e.g. Business current"
          value={value.account}
          onChange={(e) => onChange({ ...value, account: e.target.value })}
        />
      </label>
      <label>
        Prepared by · entered operator name
        <input
          aria-label="Cheque operator"
          maxLength={100}
          placeholder={state.profile.operator || "Operator name"}
          value={value.operator}
          onChange={(e) => onChange({ ...value, operator: e.target.value })}
        />
      </label>
      <small>
        These details are stored in the register, not printed on the cheque.
        PDF/previews are recorded as preparations; Issued status is confirmed
        separately.
      </small>
      {duplicate && (
        <div className="cheque-alert">
          <strong>Duplicate cheque number · {duplicate.status}</strong>
          <p>
            {duplicate.payee} · {lkr(duplicate.cents)} ·{" "}
            {duplicate.events.length} history event(s)
          </p>
          <label>
            Reason for preparing another copy
            <textarea
              aria-label="Cheque reprint reason"
              maxLength={400}
              value={value.reason}
              onChange={(e) => onChange({ ...value, reason: e.target.value })}
            />
          </label>
        </div>
      )}
      <a href="#cheque-register">Open cheque register & history →</a>
    </details>
  );
}
