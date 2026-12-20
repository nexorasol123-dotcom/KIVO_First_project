import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  Download,
  FileCheck2,
  FolderOpen,
  LockKeyhole,
  Plus,
  QrCode,
  Search,
  Upload,
} from "lucide-react";
import {
  jobDeadline,
  jobStages,
  parseJobToken,
  type PrintJobRecord,
  type JobArtwork,
} from "../../../electron/job-domain.mjs";
import {
  documentTotals,
  moneyCents,
  type BusinessCommand,
} from "../../../electron/business-domain.mjs";
import { useBusiness } from "../business/useBusiness";
import { businessCommand, lkr, readBusiness } from "../business/storage";
import { loadProjects } from "../design/storage";
import type { DesignDocument } from "../design/model";
import { downloadFile, dataUrlBlob } from "../design/files";
import {
  fileDataUrl,
  jobLabelPdf,
  qrImage,
  scanJobImage,
  jobToday,
} from "./jobFiles";
import "./jobs.css";
import { WebcamScanner } from "./WebcamScanner";
import { normalizeJobNumber } from "./jobLookup";

const initial = () => ({
  id: "",
  sourceDocument: "",
  title: "",
  customer: "",
  contact: "",
  dueDate: jobToday(),
  paper: "",
  size: "",
  finishing: "",
  notes: "",
  description: "",
  quantity: 1,
  price: "0",
});
function routeId() {
  const match = /^#jobs\/([-a-zA-Z0-9]{8,80})$/.exec(location.hash);
  return match?.[1] || "";
}
export default function JobWorkspace({
  notify,
}: {
  notify: (message: string) => void;
}) {
  const { state, error: storageError } = useBusiness(),
    [selected, setSelected] = useState(routeId),
    [draft, setDraft] = useState(initial),
    [create, setCreate] = useState(false),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("All"),
    [operator, setOperator] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [scan, setScan] = useState(""),
    [camera, setCamera] = useState(false),
    [qr, setQr] = useState(""),
    [approvedBy, setApprovedBy] = useState(""),
    [approvalNote, setApprovalNote] = useState(""),
    [reason, setReason] = useState(""),
    [version, setVersion] = useState(""),
    [label, setLabel] = useState(""),
    [ack, setAck] = useState(false),
    [preview, setPreview] = useState<JobArtwork | null>(null),
    [projects, setProjects] = useState<DesignDocument[]>([]),
    [projectId, setProjectId] = useState(""),
    [today, setToday] = useState(jobToday);
  const closeCamera = useCallback(() => setCamera(false), []);
  const jobs = state.jobs || [],
    job = jobs.find((j) => j.id === selected),
    approved = job?.artworks.find((a) => a.id === job.approval?.versionId),
    chosen = job?.artworks.find((a) => a.id === version);
  useEffect(() => {
    const sync = () => {
      setSelected(routeId());
      setVersion("");
      setAck(false);
      setReason("");
      setPreview(null);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    let active = true;
    if (job)
      void qrImage(job)
        .then((q) => {
          if (active) setQr(q);
        })
        .catch((e) => setError(e.message));
    return () => {
      active = false;
    };
  }, [job]);
  useEffect(() => {
    void loadProjects()
      .then(setProjects)
      .catch((e) => setError(e.message));
    const id = sessionStorage.getItem("printflow-job-source");
    if (id) {
      void readBusiness()
        .then((s) => {
          const d = s.documents.find(
            (d) => d.id === id && d.status !== "Cancelled",
          );
          if (d) {
            setDraft({
              ...initial(),
              ...(d.jobSpecs || {}),
              sourceDocument: d.id,
              customer: d.customer,
              contact: d.contact,
              title: d.lines[0].description,
            });
            setCreate(true);
          }
          sessionStorage.removeItem("printflow-job-source");
        })
        .catch((e) => setError(e.message));
    }
  }, []);
  useEffect(() => {
    const timer = setInterval(() => setToday(jobToday()), 60000);
    return () => clearInterval(timer);
  }, []);
  async function run(command: BusinessCommand) {
    setBusy(true);
    setError("");
    try {
      return await businessCommand(command);
    } catch (e) {
      setError(String((e as Error).message));
      return null;
    } finally {
      setBusy(false);
    }
  }
  function open(id: string) {
    location.hash = `#jobs/${id}`;
    setSelected(id);
    setCreate(false);
    setVersion("");
    setAck(false);
    setReason("");
    setError("");
  }
  function lookup(value: string) {
    const id =
      parseJobToken(value) ||
      jobs.find((j) => j.number === normalizeJobNumber(value))
        ?.id;
    if (!id || !jobs.some((j) => j.id === id)) {
      setError(
        "Job not found in this workspace. Restore the matching workspace backup or scan the correct label.",
      );
      return;
    }
    setScan("");
    open(id);
  }
  async function save() {
    try {
      const source = state.documents.find((d) => d.id === draft.sourceDocument),
        old = jobs.find((j) => j.id === draft.id);
      const result = await run({
        op: "saveJob",
        payload: {
          id: draft.id || undefined,
          sourceDocument: draft.sourceDocument || undefined,
          title: draft.title,
          customer: draft.customer,
          contact: draft.contact,
          dueDate: draft.dueDate,
          specs: {
            paper: draft.paper,
            size: draft.size,
            finishing: draft.finishing,
            notes: draft.notes,
          },
          lines: old?.lines ||
            source?.lines || [
              {
                description: draft.description || draft.title,
                quantity: draft.quantity,
                unitCents: moneyCents(draft.price),
              },
            ],
          discountCents: old?.discountCents ?? source?.discountCents ?? 0,
          operator: operator || state.profile.operator,
        },
      });
      if (result) {
        open(result.jobs![0].id);
        notify("Job saved with its own specification and pricing snapshot.");
      }
    } catch (e) {
      setError(String((e as Error).message));
    }
  }
  function edit(j: PrintJobRecord) {
    setDraft({
      id: j.id,
      sourceDocument: j.sourceDocument || "",
      title: j.title,
      customer: j.customer,
      contact: j.contact,
      dueDate: j.dueDate,
      paper: j.specs.paper,
      size: j.specs.size,
      finishing: j.specs.finishing,
      notes: j.specs.notes,
      description: j.lines[0].description,
      quantity: j.lines[0].quantity,
      price: String(j.lines[0].unitCents / 100),
    });
    setCreate(true);
  }
  async function addFile(file?: File) {
    if (!job || !file) return;
    try {
      if (file.size > 3000000)
        throw Error(
          "Artwork must be at most 3 MB. Export a smaller print PDF/image before attaching.",
        );
      const dataUrl = await fileDataUrl(file);
      const result = await run({
        op: "addJobArtwork",
        payload: {
          id: job.id,
          label: label.trim() || file.name,
          filename: file.name,
          mime: file.type,
          dataUrl,
          operator: operator || state.profile.operator,
        },
      });
      if (result) {
        setVersion(
          result.jobs!.find((j) => j.id === job.id)!.artworks.at(-1)!.id,
        );
        setLabel("");
        setAck(false);
        notify(
          "New artwork version captured. Editing the source design will not change this copy.",
        );
      }
    } catch (e) {
      setError(String((e as Error).message));
    }
  }
  async function attachProject() {
    const p = projects.find((p) => p.id === projectId);
    if (!p) return;
    setBusy(true);
    try {
      const { exportDesign } = await import("../design/export");
      const data = await exportDesign(
        { ...p, dpi: 150 },
        "pdf",
        p.pages.map((_, i) => i),
        () => {},
      );
      await addFile(
        new File([data], `${p.name.slice(0, 80)}.pdf`, {
          type: "application/pdf",
        }),
      );
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  }
  async function lockedDownload() {
    if (!job || !approved) return;
    const s = await run({
      op: "prepareJobArtwork",
      payload: {
        id: job.id,
        operator: operator || state.profile.operator,
        versionId: approved.id,
      },
    });
    if (s) {
      const current = s.jobs!.find((j) => j.id === job.id)!,
        a = current.artworks.find((a) => a.id === current.approval?.versionId)!;
      downloadFile(dataUrlBlobForArtwork(a), a.filename);
      notify(`Locked artwork v${a.version} downloaded. No print job was sent.`);
    }
  }
  const due = jobs.filter((j) => jobDeadline(j, today) === "Due today").length,
    overdue = jobs.filter((j) => jobDeadline(j, today) === "Overdue").length;
  const filtered = jobs.filter(
    (j) =>
      `${j.number} ${j.title} ${j.customer}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === "All" || filter === "Due today" || filter === "Overdue"
        ? filter === "All" || jobDeadline(j, today) === filter
        : j.status === filter),
  );
  return (
    <div className="job-workspace">
      <header className="job-hero">
        <div>
          <span>PRINTFLOW / JOB WORKSPACE</span>
          <h1>
            Every detail, connected.
            <br />
            <em>Every deadline, in sight.</em>
          </h1>
          <p>
            Scan the envelope. Open the right job. Work from the approved
            version.
          </p>
          <div className="job-hero-pills">
            <span>
              <LockKeyhole size={13} /> Version-locked artwork
            </span>
            <span>
              <QrCode size={13} /> Local QR tracking
            </span>
          </div>
        </div>
        <button
          onClick={() => {
            setDraft(initial());
            setCreate(true);
          }}
        >
          <Plus size={17} /> New job
        </button>
      </header>
      <div className="job-pulse">
        {[
          [
            "Open jobs",
            jobs.filter((j) => !["Delivered", "Cancelled"].includes(j.status))
              .length,
          ],
          ["Due today", due],
          ["Overdue", overdue],
          ["Ready to deliver", jobs.filter((j) => j.status === "Ready").length],
        ].map(([name, count]) => (
          <button
            key={name}
            onClick={() =>
              setFilter(
                name === "Due today" || name === "Overdue"
                  ? String(name)
                  : name === "Ready to deliver"
                    ? "Ready"
                    : "All",
              )
            }
          >
            <span>{name}</span>
            <strong>{count}</strong>
          </button>
        ))}
      </div>
      <section className="job-scan-bar">
        <QrCode size={23} />
        <div>
          <strong>Find your job in seconds</strong>
          <small>
            Type a job number, scan with your webcam, or upload a QR photo.
          </small>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookup(scan);
          }}
        >
          <input
            aria-label="Scan job code"
            placeholder="Job number: 1 or JOB-00001"
            value={scan}
            onChange={(e) => setScan(e.target.value)}
          />
          <button type="submit">
            Open job <ArrowRight size={15} />
          </button>
        </form>
        <button className="job-primary" onClick={() => setCamera(true)}><QrCode size={18}/> Webcam scan</button>
        {camera && <WebcamScanner onClose={closeCamera} onCode={lookup}/>}
        <label className="job-upload-button">
          <Upload size={15} /> QR photo
          <input
            aria-label="Scan job QR photo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) {
                setBusy(true);
                void scanJobImage(file)
                  .then((id) => lookup(`PRINTFLOW:JOB:${id}`))
                  .catch((e) => setError(e.message))
                  .finally(() => setBusy(false));
              }
            }}
          />
        </label>
      </section>
      {(error || storageError) && (
        <p className="job-error" role="alert">
          {error || storageError}
        </p>
      )}
      <div className="job-main-grid">
        <aside className="job-library">
          <div className="job-library-header">
            <h2>
              <FolderOpen size={18} /> Your jobs
            </h2>
            <label>
              <Search size={15} />
              <input
                aria-label="Search jobs"
                placeholder="Find a job or customer…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter jobs"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {["All", "Due today", "Overdue", ...jobStages].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </div>
          <div className="job-card-list">
            {filtered.map((j) => (
              <button
                className={`job-summary-card ${j.id === selected ? "selected" : ""}`}
                key={j.id}
                onClick={() => open(j.id)}
              >
                <span>
                  <b>{j.number}</b>
                  <i
                    className={`job-due-badge ${jobDeadline(j, today).replace(" ", "-").toLowerCase()}`}
                  >
                    {jobDeadline(j, today)}
                  </i>
                </span>
                <strong>{j.title}</strong>
                <small>{j.customer}</small>
                <footer>
                  <span>{j.status}</span>
                  <span>
                    <CalendarDays size={12} /> {j.dueDate}
                  </span>
                </footer>
              </button>
            ))}
            {!filtered.length && (
              <div className="job-empty">
                <FolderOpen size={26} />
                <strong>
                  {jobs.length
                    ? "No jobs match this view"
                    : "Your next job starts here"}
                </strong>
                <p>
                  Create a job or send a saved quotation/invoice here. Your real
                  work appears in this list.
                </p>
              </div>
            )}
          </div>
        </aside>
        <main className="job-detail">
          {create ? (
            <section className="job-panel">
              <div className="job-panel-heading">
                <div>
                  <span>QUICK JOB CARD</span>
                  <h2>
                    {draft.id ? "Edit job specifications" : "Create a job card"}
                  </h2>
                </div>
                <button onClick={() => setCreate(false)}>Close</button>
              </div>
              <p className="job-create-intro">Start with the essentials. Add paper, finishing and pricing when you need them.</p>
              <div className="job-form-grid job-simple-form">
                <label>
                  Job title
                  <input
                    aria-label="Job title"
                    maxLength={120}
                    value={draft.title}
                    onChange={(e) =>
                      setDraft({ ...draft, title: e.target.value })
                    }
                  />
                </label>
                <label>
                  Start from a quotation / invoice
                  <select
                    aria-label="Job source document"
                    value={draft.sourceDocument}
                    disabled={!!draft.id}
                    onChange={(e) => {
                      const d = state.documents.find(
                        (d) => d.id === e.target.value,
                      );
                      setDraft({
                        ...draft,
                        ...(d?.jobSpecs || {}),
                        sourceDocument: e.target.value,
                        customer: d?.customer || draft.customer,
                        contact: d?.contact || draft.contact,
                      });
                    }}
                  >
                    <option value="">Manual job · enter your own specs</option>
                    {state.documents
                      .filter((d) => d.status !== "Cancelled")
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.number} · {d.customer}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Customer
                  <input
                    aria-label="Job customer"
                    maxLength={160}
                    value={draft.customer}
                    onChange={(e) =>
                      setDraft({ ...draft, customer: e.target.value })
                    }
                  />
                </label>
                <label>
                  Delivery date · Sri Lanka
                  <input
                    aria-label="Job due date"
                    type="date"
                    value={draft.dueDate}
                    onChange={(e) =>
                      setDraft({ ...draft, dueDate: e.target.value })
                    }
                  />
                </label>
                <label>
                  Operator name
                  <input
                    aria-label="Job operator"
                    maxLength={100}
                    placeholder={
                      state.profile.operator || "Entered operator name"
                    }
                    value={operator}
                    onChange={(e) => setOperator(e.target.value)}
                  />
                </label>
              </div>
              <details className="job-extra-details"><summary>Paper, size, pricing & extra details <span>Optional</span></summary><div className="job-form-grid">                <label>
                  Paper / stock
                  <input
                    aria-label="Job paper"
                    maxLength={100}
                    placeholder="e.g. 300 gsm matte"
                    value={draft.paper}
                    onChange={(e) =>
                      setDraft({ ...draft, paper: e.target.value })
                    }
                  />
                </label>
                <label>
                  Finished size
                  <input
                    aria-label="Job size"
                    maxLength={100}
                    placeholder="e.g. A5 · 148 × 210 mm"
                    value={draft.size}
                    onChange={(e) =>
                      setDraft({ ...draft, size: e.target.value })
                    }
                  />
                </label>
                <label>
                  Finishing
                  <input
                    aria-label="Job finishing"
                    maxLength={100}
                    placeholder="e.g. trim, fold, laminate"
                    value={draft.finishing}
                    onChange={(e) =>
                      setDraft({ ...draft, finishing: e.target.value })
                    }
                  />
                </label>
                {!draft.sourceDocument && !draft.id && (
                  <>
                    <label>
                      Quantity
                      <input
                        aria-label="Job quantity"
                        type="number"
                        min="1"
                        value={draft.quantity}
                        onChange={(e) =>
                          setDraft({ ...draft, quantity: +e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Unit selling price · LKR
                      <input
                        aria-label="Job unit price"
                        value={draft.price}
                        onChange={(e) =>
                          setDraft({ ...draft, price: e.target.value })
                        }
                      />
                    </label>
                  </>
                )}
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
                  Notes
                  <textarea
                    maxLength={260}
                    value={draft.notes}
                    onChange={(e) =>
                      setDraft({ ...draft, notes: e.target.value })
                    }
                  />
                </label>
</div></details>
              <button
                className="job-primary"
                disabled={busy}
                onClick={() => void save()}
              >
                Save job card <Check size={16} />
              </button>
            </section>
          ) : job ? (
            <>
              <section className="job-panel job-title-panel">
                <div>
                  <span>
                    {job.number} · {job.status}
                  </span>
                  <h2>{job.title}</h2>
                  <p>
                    {job.customer} · {job.contact || "No contact entered"}
                  </p>
                </div>
                <div
                  className={`job-delivery-chip ${jobDeadline(job, today) === "Overdue" ? "late" : ""}`}
                >
                  <CalendarDays size={18} />
                  <strong>{job.dueDate}</strong>
                  <small>{jobDeadline(job, today)} · Asia/Colombo</small>
                </div>
              </section>
              <div className="job-stage-track">
                {[
                  "Designing",
                  "Awaiting approval",
                  "Printing",
                  "Ready",
                  "Delivered",
                ].map((s, i) => (
                  <div key={s} className={s === job.status ? "active" : ""}>
                    <span>{i + 1}</span>
                    <small>{s}</small>
                  </div>
                ))}
              </div>
              <div className="job-detail-columns">
                <section className="job-panel">
                  <div className="job-panel-heading">
                    <h3>Print specifications</h3>
                    {!job.approval &&
                      ["Designing", "Awaiting approval"].includes(
                        job.status,
                      ) && (
                        <button onClick={() => edit(job)}>Edit specs</button>
                      )}
                  </div>
                  <dl className="job-specs">
                    {[
                      ["Paper / stock", job.specs.paper],
                      ["Finished size", job.specs.size],
                      ["Finishing", job.specs.finishing],
                      ["Notes", job.specs.notes],
                    ].map(([label, v]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{v || "Not specified"}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="job-price-lines">
                    {job.lines.map((l, i) => (
                      <p key={i}>
                        <span>
                          {l.description} × {l.quantity}
                        </span>
                        <b>{lkr(l.quantity * l.unitCents)}</b>
                      </p>
                    ))}
                    <strong>Job total {lkr(documentTotals(job).total)}</strong>
                  </div>
                  <button
                    className="job-repeat"
                    disabled={busy}
                    onClick={async () => {
                      const s = await run({
                        op: "repeatJobQuotation",
                        payload: { id: job.id, date: jobToday() },
                      });
                      if (s) {
                        sessionStorage.setItem(
                          "printflow-open-document",
                          s.documents[0].id,
                        );
                        location.hash = "#quotations";
                        notify(
                          "New repeat quotation created from the saved specs and historical prices. Review pricing before issuing.",
                        );
                      }
                    }}
                  >
                    <Copy size={16} /> Repeat order → new quotation
                  </button>
                  <small>
                    Copies specs and historical prices into a new draft. No
                    previous payment, approval or job stage is carried forward.
                  </small>
                </section>
                <section className="job-panel job-qr-panel">
                  <span>ENVELOPE QR LABEL</span>
                  {qr && <img src={qr} alt={`QR code for ${job.number}`} />}
                  <strong>{job.number}</strong>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        downloadFile(
                          new Blob([new Uint8Array(await jobLabelPdf(job))], {
                            type: "application/pdf",
                          }),
                          `${job.number}-QR-label.pdf`,
                        );
                      } catch (e) {
                        setError(String((e as Error).message));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Download size={15} /> Download QR label PDF
                  </button>
                  <button
                    disabled={!qr}
                    onClick={() =>
                      downloadFile(dataUrlBlob(qr), `${job.number}-QR.png`)
                    }
                  >
                    Download QR PNG
                  </button>
                  <small>
                    100 × 60 mm label. Scan into PrintFlow on a workspace
                    containing this job. No public customer link or automatic
                    printing.
                  </small>
                </section>
              </div>
              <section className="job-panel">
                <div className="job-panel-heading">
                  <div>
                    <span>ARTWORK VAULT</span>
                    <h3>
                      {job.approval
                        ? "Approved version, locked to this job"
                        : "Keep every version clear"}
                    </h3>
                  </div>
                  <span
                    className={`job-lock-badge ${job.approval ? "locked" : ""}`}
                  >
                    <LockKeyhole size={15} />
                    {job.approval ? "Locked" : "Approval required"}
                  </span>
                </div>
                <label>
                  Operator for uploads / status changes
                  <input
                    aria-label="Artwork operator"
                    maxLength={100}
                    placeholder={state.profile.operator || "Operator name"}
                    value={operator}
                    onChange={(e) => setOperator(e.target.value)}
                  />
                </label>
                {job.approval && approved ? (
                  <div className="job-approved">
                    <FileCheck2 size={25} />
                    <div>
                      <strong>
                        Version {approved.version} · {approved.label}
                      </strong>
                      <p>
                        Approved by {job.approval.approvedBy} · recorded by{" "}
                        {job.approval.recordedBy}
                        <br />
                        {new Date(job.approval.at).toLocaleString()}
                      </p>
                      {job.approval.note && <p>{job.approval.note}</p>}
                    </div>
                    <button
                      disabled={busy || job.status === "Cancelled"}
                      onClick={() => void lockedDownload()}
                    >
                      <Download size={15} /> Download locked artwork
                    </button>
                  </div>
                ) : (
                  <div className="job-artwork-import">
                    <label>
                      Version label
                      <input
                        aria-label="Artwork version label"
                        maxLength={100}
                        placeholder="e.g. Customer revision 2"
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                      />
                    </label>
                    <label className="job-upload-button">
                      <Upload size={15} /> Attach PDF or image
                      <input
                        aria-label="Upload job artwork"
                        type="file"
                        accept="application/pdf,image/png,image/jpeg,image/webp"
                        disabled={
                          busy ||
                          !["Designing", "Awaiting approval"].includes(
                            job.status,
                          )
                        }
                        onChange={(e) => {
                          void addFile(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <small>
                      Immutable snapshot · max 3 MB per file · version changes
                      require fresh approval.
                    </small>
                    {projects.length > 0 && (
                      <div className="job-form-grid">
                        <label>
                          Or attach a saved Promotion / Calendar design
                          <select
                            aria-label="Saved job design"
                            value={projectId}
                            onChange={(e) => setProjectId(e.target.value)}
                          >
                            <option value="">Choose saved design…</option>
                            {projects.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          disabled={
                            !projectId ||
                            busy ||
                            !["Designing", "Awaiting approval"].includes(
                              job.status,
                            )
                          }
                          onClick={() => void attachProject()}
                        >
                          Capture saved design PDF
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <div className="job-version-list">
                  {job.artworks.map((a) => (
                    <button
                      className={version === a.id ? "chosen" : ""}
                      key={a.id}
                      onClick={() => {
                        setVersion(a.id);
                        setPreview(a);
                        setAck(false);
                      }}
                    >
                      <span>V{a.version}</span>
                      <div>
                        <strong>{a.label}</strong>
                        <small>
                          {a.filename} ·{" "}
                          {new Date(a.createdAt).toLocaleDateString()}
                        </small>
                      </div>
                      {a.id === job.approval?.versionId ? (
                        <LockKeyhole size={17} />
                      ) : (
                        <Search size={17} />
                      )}
                    </button>
                  ))}
                </div>
                {preview && (
                  <div className="job-artwork-preview">
                    <div>
                      <strong>
                        Review version {preview.version} · {preview.label}
                      </strong>
                      <button onClick={() => setPreview(null)}>Close</button>
                    </div>
                    {preview.mime.startsWith("image/") ? (
                      <img
                        src={preview.dataUrl}
                        alt={`Artwork version ${preview.version}`}
                      />
                    ) : (
                      <p>
                        PDF artwork: download this exact version and inspect
                        every page in your PDF viewer before approval.
                      </p>
                    )}
                    <button
                      onClick={() =>
                        downloadFile(
                          dataUrlBlobForArtwork(preview),
                          preview.filename,
                        )
                      }
                    >
                      Download version {preview.version} for review
                    </button>
                  </div>
                )}
                {!job.approval &&
                  chosen &&
                  ["Designing", "Awaiting approval"].includes(job.status) && (
                    <div className="job-approval-form">
                      <h3>Lock version {chosen.version} for production</h3>
                      <div className="job-form-grid">
                        <label>
                          Customer / approver name
                          <input
                            aria-label="Artwork approved by"
                            maxLength={100}
                            value={approvedBy}
                            onChange={(e) => setApprovedBy(e.target.value)}
                          />
                        </label>
                        <label>
                          Approval reference / note
                          <input
                            aria-label="Artwork approval note"
                            maxLength={400}
                            placeholder="e.g. Customer WhatsApp approval, 19 Dec"
                            value={approvalNote}
                            onChange={(e) => setApprovalNote(e.target.value)}
                          />
                        </label>
                      </div>
                      <label className="job-check">
                        <input
                          aria-label="Confirm artwork reviewed"
                          type="checkbox"
                          checked={ack}
                          onChange={(e) => setAck(e.target.checked)}
                        />{" "}
                        I reviewed this exact file and recorded the customer’s
                        approval
                      </label>
                      <button
                        className="job-primary"
                        disabled={busy || !ack || !approvedBy.trim()}
                        onClick={async () => {
                          const s = await run({
                            op: "approveJobArtwork",
                            payload: {
                              id: job.id,
                              versionId: chosen.id,
                              approvedBy,
                              note: approvalNote,
                              operator: operator || state.profile.operator,
                            },
                          });
                          if (s) {
                            setAck(false);
                            notify(
                              "Approved artwork version is now locked to the job.",
                            );
                          }
                        }}
                      >
                        <LockKeyhole size={15} /> Lock approved version
                      </button>
                    </div>
                  )}
                <div className="job-stage-actions">
                  <label>
                    Reason (required for cancellation / unlocking)
                    <input
                      aria-label="Job change reason"
                      maxLength={400}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <div>
                    {!job.approval && job.status === "Designing" && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          void run({
                            op: "jobStatus",
                            payload: {
                              id: job.id,
                              status: "Awaiting approval",
                              operator: operator || state.profile.operator,
                            },
                          })
                        }
                      >
                        Request approval
                      </button>
                    )}
                    {job.approval &&
                      ["Awaiting approval", "Printing", "Ready"].includes(
                        job.status,
                      ) && (
                        <button
                          className="job-primary"
                          disabled={busy}
                          onClick={() =>
                            void run({
                              op: "jobStatus",
                              payload: {
                                id: job.id,
                                status:
                                  job.status === "Awaiting approval"
                                    ? "Printing"
                                    : job.status === "Printing"
                                      ? "Ready"
                                      : "Delivered",
                                operator: operator || state.profile.operator,
                              },
                            })
                          }
                        >
                          Mark{" "}
                          {job.status === "Awaiting approval"
                            ? "Printing"
                            : job.status === "Printing"
                              ? "Ready"
                              : "Delivered"}
                        </button>
                      )}
                    {job.approval &&
                      !["Delivered", "Cancelled"].includes(job.status) && (
                        <button
                          disabled={busy || !reason.trim()}
                          onClick={() =>
                            void run({
                              op: "revokeJobApproval",
                              payload: {
                                id: job.id,
                                reason,
                                operator: operator || state.profile.operator,
                              },
                            })
                          }
                        >
                          Unlock & require reapproval
                        </button>
                      )}
                    {!["Delivered", "Cancelled"].includes(job.status) && (
                      <button
                        disabled={busy || !reason.trim()}
                        onClick={() =>
                          void run({
                            op: "jobStatus",
                            payload: {
                              id: job.id,
                              status: "Cancelled",
                              reason,
                              operator: operator || state.profile.operator,
                            },
                          })
                        }
                      >
                        Cancel job
                      </button>
                    )}
                  </div>
                  <small>
                    Approval is recorded by an operator, not a customer
                    e-signature. Status changes never send physical print jobs.
                  </small>
                </div>
              </section>
              <section className="job-panel">
                <h3>Job timeline</h3>
                <div className="job-timeline">
                  {[...job.events].reverse().map((e) => (
                    <article key={e.id}>
                      <span />
                      <div>
                        <strong>{e.action}</strong>
                        <p>{e.note}</p>
                        <small>
                          {e.operator} · {new Date(e.at).toLocaleString()}
                        </small>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <section className="job-panel job-empty">
              <QrCode size={44} />
              <h2>
                {selected
                  ? "Job unavailable in this workspace"
                  : "One envelope. The whole story."}
              </h2>
              <p>
                {selected
                  ? "This job may belong to another local workspace. Restore its backup or choose a job from the list."
                  : "Choose a job to see its specs, approved artwork, QR label and deadline. Create your first job to get started."}
              </p>
              <button
                className="job-primary"
                onClick={() => {
                  setDraft(initial());
                  setCreate(true);
                }}
              >
                Create a job card <Plus size={16} />
              </button>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
function dataUrlBlobForArtwork(art: JobArtwork) {
  if (art.mime.startsWith("image/")) return dataUrlBlob(art.dataUrl);
  const data = atob(art.dataUrl.split(",")[1]),
    bytes = Uint8Array.from(data, (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: art.mime });
}
