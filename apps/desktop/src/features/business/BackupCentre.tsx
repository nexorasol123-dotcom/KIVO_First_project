import { useState } from "react";
import { Download, ShieldCheck, Upload } from "lucide-react";
import {
  captureBackup,
  parseBackup,
  restoreBackup,
  type WorkspaceBackup,
} from "./backup";
import { downloadFile } from "../design/files";
import "./business.css";
export default function BackupCentre() {
  const [staged, setStaged] = useState<WorkspaceBackup | null>(null),
    [recovery, setRecovery] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [appearance, setAppearance] = useState(false);
  async function exportBackup(safety = false) {
    setBusy(true);
    setError("");
    try {
      const b = await captureBackup();
      downloadFile(
        new Blob([JSON.stringify(b)], { type: "application/json" }),
        `PrintFlow-${safety ? "recovery" : "backup"}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
      );
      if (safety) setRecovery(b.checksum);
      setMessage(
        `Backup prepared: ${b.payload.designs.length} design projects, ${b.payload.business.documents.length} documents, ${(b.payload.business.jobs || []).length} job cards, ${b.payload.business.cheques.length} register entries and ${(b.payload.business.chequeDrafts || []).length} cheque drafts. Save the downloaded file before continuing.`,
      );
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  }
  async function importFile(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    setStaged(null);
    setRecovery("");
    setConfirm(false);
    try {
      if (file.size > 100000000) throw Error("Backup exceeds 100 MB.");
      setStaged(await parseBackup(await file.text()));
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
          <span>PRINTFLOW / BACKUP & RESTORE</span>
          <h1>
            Your work, protected.
            <br />
            <em>Your next PC, ready.</em>
          </h1>
          <p>
            Move saved designs, local preferences, business documents and cheque
            records with a reviewed backup.
          </p>
        </div>
        <ShieldCheck size={50} />
      </header>
      <div className="business-two" style={{ marginTop: 24 }}>
        <section className="business-panel">
          <h2>
            <Download size={20} /> Create a workspace backup
          </h2>
          <p>
            Includes saved promotion/calendar projects and their embedded
            images, certificate designs/autosave, cheque layouts, brand kit,
            appearance preferences, quotations, invoices, payments, cheque
            history, saved cheque drafts, job cards, artwork snapshots/approval
            history and payee favourites.
          </p>
          <button
            className="business-primary"
            disabled={busy}
            onClick={() => void exportBackup()}
          >
            Download workspace backup
          </button>
          <p>
            The JSON backup is not encrypted and may contain customer and
            payment details. Keep it somewhere private. Fonts/built-in templates
            come with the app; session-only unsaved edits/scans, printer
            drivers, AI runtime and the separate dashboard SQLite database are
            not included.
          </p>
          <small>
            Desktop business records are backed up through the app’s validated
            bridge. Browser-preview data belongs to that browser and origin;
            export it before changing computer/browser.
          </small>
        </section>
        <section className="business-panel">
          <h2>
            <Upload size={20} /> Restore on this computer
          </h2>
          <input
            aria-label="Workspace backup file"
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              void importFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {staged ? (
            <>
              <span className="business-badge">
                Checksum verified ·{" "}
                {new Date(staged.createdAt).toLocaleString()}
              </span>
              <div className="backup-summary">
                <div>
                  <strong>{(staged.payload.business.jobs || []).length}</strong>
                  <small>Job cards & artwork</small>
                </div>
                <div>
                  <strong>
                    {(staged.payload.business.chequeDrafts || []).length}
                  </strong>
                  <small>Saved cheque drafts</small>
                </div>
                <div>
                  <strong>{staged.payload.designs.length}</strong>
                  <small>Design projects</small>
                </div>
                <div>
                  <strong>{staged.payload.business.documents.length}</strong>
                  <small>Documents</small>
                </div>
                <div>
                  <strong>{staged.payload.business.cheques.length}</strong>
                  <small>Cheques</small>
                </div>
              </div>
              <p>
                Merge adds missing records. Existing design IDs, document
                numbers and cheque identities are kept; conflicting imported
                records are skipped. Certificate/cheque layout collections are
                merged. Existing business identity, brand kit and autosave stay
                if already set.
              </p>
              <label className="business-check">
                <input
                  type="checkbox"
                  checked={appearance}
                  onChange={(e) => setAppearance(e.target.checked)}
                />{" "}
                Replace current appearance preferences with this backup
              </label>
              <button disabled={busy} onClick={() => void exportBackup(true)}>
                1. Download a recovery copy first
              </button>
              <label className="business-check">
                <input
                  aria-label="Confirm recovery backup saved"
                  type="checkbox"
                  checked={confirm}
                  onChange={(e) => setConfirm(e.target.checked)}
                />{" "}
                I saved the recovery copy and reviewed what will be merged
              </label>
              <button
                className="business-primary"
                disabled={busy || !recovery || !confirm}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    const result = await restoreBackup(
                      staged,
                      recovery,
                      appearance,
                    );
                    setMessage(
                      `Restore complete: ${result.added} design project(s) added; ${result.skipped} existing design ID(s) kept. Business records merged. Reload the app to refresh every studio.`,
                    );
                    setStaged(null);
                    setRecovery("");
                    setConfirm(false);
                  } catch (e) {
                    setError(String((e as Error).message));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                2. Restore reviewed backup
              </button>
            </>
          ) : (
            <div className="business-empty">
              Choose a PrintFlow workspace JSON backup to verify and preview its
              contents. No data changes until you confirm restore.
            </div>
          )}
        </section>
      </div>
      {error && (
        <p role="alert" className="business-error">
          {error}
        </p>
      )}
      {message && (
        <section role="status" className="business-panel">
          <p>{message}</p>
        </section>
      )}
    </div>
  );
}
