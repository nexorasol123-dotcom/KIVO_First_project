import { useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  FileCheck2,
  FileSpreadsheet,
  FolderHeart,
  Heart,
  ImagePlus,
  LayoutGrid,
  LoaderCircle,
  Palette,
  Plus,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { CertificateArtwork } from "./CertificateArtwork";
import {
  exportError,
  initialFields,
  loadDesigns,
  parseRecipients,
  templates,
  validFields,
  type CertificateFields,
  type CertificateTemplate,
  type Recipient,
  type SavedDesign,
} from "./model";
import { createCertificatePdf, downloadFile } from "./export";
import "./certificates.css";

const sample = {
  ...initialFields(templates[0]),
  recipient: "Alexandra Morgan",
  organization: "YOUR INSTITUTION",
  course: "Creative Design & Innovation",
  signatory: "Emma Williams",
  role: "Program Director",
};
const categories = [
  "All templates",
  ...new Set(templates.map((t) => t.category)),
];
function loadFavorites(): string[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("printflow-certificate-favorites") || "[]",
    );
    return Array.isArray(value)
      ? value.filter(
          (id): id is string =>
            typeof id === "string" && templates.some((t) => t.id === id),
        )
      : [];
  } catch {
    return [];
  }
}

export default function CertificateStudio({
  search,
  notify,
}: {
  search: string;
  notify: (message: string) => void;
}) {
  const [tab, setTab] = useState<"templates" | "saved" | "favorites">(
    "templates",
  );
  const [category, setCategory] = useState("All templates");
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(loadFavorites);
  const [saved, setSaved] = useState(loadDesigns);
  const [template, setTemplate] = useState(templates[0]);
  const [fields, setFields] = useState(() => initialFields(templates[0]));
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedId, setSavedId] = useState("");
  const [panel, setPanel] = useState<"content" | "design" | "bulk">("content");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientIndex, setRecipientIndex] = useState(0);
  const [csvName, setCsvName] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [issue, setIssue] = useState("");
  const cancelRef = useRef<AbortController | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const filtered = templates.filter(
    (t) =>
      (category === "All templates" || t.category === category) &&
      (tab !== "favorites" || favorites.includes(t.id)) &&
      `${t.name} ${t.category} ${t.description}`
        .toLowerCase()
        .includes(`${search} ${query}`.trim().toLowerCase()),
  );
  const filteredSaved = saved.filter((d) =>
    `${d.fields.recipient} ${d.fields.course} ${templates.find((t) => t.id === d.templateId)?.name}`
      .toLowerCase()
      .includes(`${search} ${query}`.trim().toLowerCase()),
  );
  function update<K extends keyof CertificateFields>(
    key: K,
    value: CertificateFields[K],
  ) {
    setFields((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setIssue("");
  }
  function openTemplate(next: CertificateTemplate) {
    if (busy) return;
    if (
      dirty &&
      !window.confirm(
        "Discard the unsaved certificate changes and start a new design?",
      )
    )
      return;
    setTemplate(next);
    setFields(initialFields(next));
    setSavedId("");
    setDirty(false);
    setRecipients([]);
    setCsvName("");
    setRecipientIndex(0);
    setIssue("");
    setPanel("content");
    setEditing(true);
    window.scrollTo({ top: 0 });
  }
  function openSaved(design: SavedDesign) {
    if (
      dirty &&
      !window.confirm("Discard unsaved changes and open this saved design?")
    )
      return;
    setTemplate(templates.find((t) => t.id === design.templateId)!);
    setFields({ ...design.fields });
    setSavedId(design.id);
    setDirty(false);
    setRecipients([]);
    setCsvName("");
    setIssue("");
    setEditing(true);
    setPanel("content");
    window.scrollTo({ top: 0 });
  }
  function toggleFavorite(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((f) => f !== id)
      : [...favorites, id];
    try {
      localStorage.setItem(
        "printflow-certificate-favorites",
        JSON.stringify(next),
      );
      setFavorites(next);
    } catch {
      notify("Could not save favorites. Check available device storage.");
    }
  }
  function saveDesign() {
    if (!validFields(fields)) {
      setIssue("Check the issue date and certificate fields before saving.");
      return;
    }
    const id = savedId || crypto.randomUUID();
    if (!savedId && saved.length >= 30) {
      setIssue(
        "You have 30 saved designs. Delete an older draft before saving another.",
      );
      return;
    }
    const next = [
      {
        id,
        templateId: template.id,
        fields: { ...fields },
        savedAt: new Date().toISOString(),
      },
      ...saved.filter((s) => s.id !== id),
    ];
    try {
      localStorage.setItem("printflow-certificates-v1", JSON.stringify(next));
      setSaved(next);
      setSavedId(id);
      setDirty(false);
      setIssue("");
      notify("Certificate design saved on this device.");
    } catch {
      setIssue(
        "Could not save this design. Device storage may be full; try removing the uploaded logo or deleting an older design.",
      );
    }
  }
  function deleteSaved(design: SavedDesign) {
    if (
      !window.confirm(
        `Delete the saved design for ${design.fields.recipient || "this certificate"}?`,
      )
    )
      return;
    const next = saved.filter((d) => d.id !== design.id);
    try {
      localStorage.setItem("printflow-certificates-v1", JSON.stringify(next));
      setSaved(next);
      if (savedId === design.id) {
        setSavedId("");
        setDirty(true);
      }
      notify("Saved design deleted.");
    } catch {
      notify("Could not delete the saved design.");
    }
  }
  async function importLogo(file?: File) {
    if (!file) return;
    try {
      if (
        !["image/png", "image/jpeg"].includes(file.type) ||
        file.size > 2 * 1024 * 1024
      )
        throw new Error("Choose a PNG or JPEG logo smaller than 2 MB.");
      const value = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read the logo."));
        reader.readAsDataURL(file);
      });
      const image = new Image();
      image.src = value;
      await image.decode();
      if (image.width * image.height > 20_000_000)
        throw new Error("Logo resolution must be under 20 megapixels.");
      update("logo", value);
      notify("Logo added to your certificate.");
    } catch (error) {
      setIssue(
        error instanceof Error ? error.message : "Could not open this image.",
      );
    }
  }
  async function importCsv(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1_000_000)
        throw new Error("Choose a CSV smaller than 1 MB.");
      const rows = parseRecipients(await file.text());
      setRecipients(rows);
      setCsvName(file.name);
      setRecipientIndex(0);
      setIssue("");
      notify(
        `${rows.length} recipients imported. Review them before exporting.`,
      );
    } catch (error) {
      setIssue(
        error instanceof Error ? error.message : "Could not import this CSV.",
      );
    }
  }
  async function exportPdf() {
    const validation = exportError(fields, recipients.length > 0);
    if (validation) {
      setIssue(validation);
      return;
    }
    const controller = new AbortController();
    cancelRef.current = controller;
    setBusy(true);
    setProgress(0);
    setIssue("");
    try {
      const bytes = await createCertificatePdf(
        template,
        fields,
        recipients,
        setProgress,
        controller.signal,
      );
      const name =
        (recipients.length
          ? `${template.name}-${recipients.length}-certificates`
          : fields.recipient
        )
          .replace(/[^\p{L}\p{N} ._-]/gu, "")
          .slice(0, 90) || "certificate";
      downloadFile(
        new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" }),
        `${name}.pdf`,
      );
      notify(
        `${recipients.length || 1} certificate${recipients.length > 1 ? "s" : ""} exported. Review your PDF before printing.`,
      );
    } catch (error) {
      if (controller.signal.aborted) notify("Certificate export cancelled.");
      else
        setIssue(
          error instanceof Error
            ? error.message
            : "Export failed. Please try again.",
        );
    } finally {
      setBusy(false);
      cancelRef.current = null;
    }
  }
  const previewFields = recipients.length
    ? {
        ...fields,
        recipient: recipients[recipientIndex].name,
        course: recipients[recipientIndex].course || fields.course,
        serial: `${fields.serial}-${String(recipientIndex + 1).padStart(3, "0")}`,
      }
    : fields;
  return (
    <main className="certificate-studio" id="certificates">
      {editing ? (
        <>
          <div className="studio-editor-heading">
            <div>
              <button
                className="studio-back"
                onClick={() => setEditing(false)}
                disabled={busy}
              >
                <ArrowLeft size={14} />
                All templates
              </button>
              <h1>
                {template.name}
                <span className="studio-edit-label">PERSONALIZE</span>
              </h1>
              <p>
                <span className={`save-dot ${dirty ? "unsaved" : ""}`} />
                {dirty
                  ? "Unsaved changes"
                  : savedId
                    ? "Saved on this device"
                    : "Make this moment their own"}{" "}
                · A4 landscape
              </p>
            </div>
            <div className="studio-heading-buttons">
              <button className="button" onClick={saveDesign} disabled={busy}>
                <Save size={15} />
                Save design
              </button>
              <button
                className="studio-primary"
                onClick={exportPdf}
                disabled={busy}
              >
                {busy ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <ArrowDownToLine size={16} />
                )}{" "}
                {busy
                  ? `Preparing ${progress}/${recipients.length || 1}`
                  : `Export ${recipients.length ? `${recipients.length} certificates` : "PDF"}`}
              </button>
            </div>
          </div>
          {issue && (
            <div className="studio-error" role="alert">
              <CircleHelp size={17} />
              <span>{issue}</span>
              <button
                aria-label="Dismiss certificate error"
                onClick={() => setIssue("")}
              >
                <X size={15} />
              </button>
            </div>
          )}
          <div className="certificate-editor-layout">
            <section className="certificate-preview-panel">
              <div className="preview-toolbar">
                <span>
                  <span className="dot" />
                  LIVE PREVIEW
                </span>
                <span>
                  {template.category}
                  <i />
                  297 × 210 mm
                </span>
              </div>
              <div className="certificate-canvas" ref={previewRef}>
                <CertificateArtwork
                  template={template}
                  fields={previewFields}
                />
              </div>
              <div className="preview-bottom">
                <span>
                  <ShieldCheck size={14} />
                  300 DPI export · A4 landscape
                </span>
                <span>Actual content preview</span>
              </div>
              {recipients.length > 0 && (
                <label className="recipient-select">
                  Preview recipient
                  <select
                    aria-label="Preview recipient"
                    value={recipientIndex}
                    onChange={(e) => setRecipientIndex(Number(e.target.value))}
                  >
                    {recipients.map((r, i) => (
                      <option key={i} value={i}>
                        {i + 1}. {r.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="certificate-tip">
                <Sparkles size={18} />
                <p>
                  A beautiful detail makes a lasting impression.
                  <small>
                    Personalize the recipient, add your institution’s logo and
                    make every milestone feel special.
                  </small>
                </p>
              </div>
            </section>
            <aside className="certificate-controls">
              <div className="controls-heading">
                <SlidersHorizontal size={17} />
                <h2>Make it yours</h2>
              </div>
              <div className="control-tabs">
                {(["content", "design", "bulk"] as const).map((p) => (
                  <button
                    key={p}
                    className={panel === p ? "selected" : ""}
                    onClick={() => setPanel(p)}
                  >
                    {p === "content" ? (
                      <FileCheck2 size={14} />
                    ) : p === "design" ? (
                      <Palette size={14} />
                    ) : (
                      <FileSpreadsheet size={14} />
                    )}{" "}
                    {p === "bulk"
                      ? "Bulk create"
                      : p[0].toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
              <fieldset disabled={busy} className="certificate-fieldset">
                {panel === "content" ? (
                  <div className="certificate-form">
                    <div className="form-section-title">
                      THE DETAILS THAT MATTER
                    </div>
                    {(
                      [
                        [
                          "recipient",
                          "Recipient name",
                          "e.g. Alexandra Morgan",
                          100,
                        ],
                        [
                          "organization",
                          "Institution / organization",
                          "Your institution name",
                          100,
                        ],
                        [
                          "course",
                          "Course / achievement",
                          "e.g. Graphic Design Fundamentals",
                          140,
                        ],
                        ["title", "Certificate subtitle", "OF COMPLETION", 50],
                      ] as const
                    ).map(([key, label, placeholder, max]) => (
                      <label key={key}>
                        {label}
                        <input
                          value={fields[key]}
                          maxLength={max}
                          placeholder={placeholder}
                          onChange={(e) => update(key, e.target.value)}
                        />
                      </label>
                    ))}
                    <label>
                      Recognition message
                      <textarea
                        value={fields.message}
                        maxLength={180}
                        rows={3}
                        onChange={(e) => update("message", e.target.value)}
                      />
                      <small>{fields.message.length}/180 characters</small>
                    </label>
                    <div className="form-pair">
                      <label>
                        Issue date
                        <input
                          type="date"
                          value={fields.date}
                          onChange={(e) => update("date", e.target.value)}
                        />
                      </label>
                      <label>
                        Certificate number
                        <input
                          value={fields.serial}
                          maxLength={40}
                          onChange={(e) => update("serial", e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="form-section-title">SIGNED WITH PRIDE</div>
                    <label>
                      Signatory name
                      <input
                        value={fields.signatory}
                        maxLength={80}
                        placeholder="e.g. Emma Williams"
                        onChange={(e) => update("signatory", e.target.value)}
                      />
                    </label>
                    <label>
                      Signatory role
                      <input
                        value={fields.role}
                        maxLength={80}
                        onChange={(e) => update("role", e.target.value)}
                      />
                    </label>
                  </div>
                ) : panel === "design" ? (
                  <div className="certificate-form">
                    <div className="form-section-title">
                      A LITTLE PERSONALITY
                    </div>
                    <label>
                      Accent color
                      <div className="color-picker">
                        <input
                          aria-label="Certificate accent color"
                          type="color"
                          value={fields.accent}
                          onChange={(e) => update("accent", e.target.value)}
                        />
                        <span>{fields.accent.toUpperCase()}</span>
                        <button
                          type="button"
                          onClick={() => update("accent", template.color)}
                        >
                          Reset
                        </button>
                      </div>
                    </label>
                    <div className="color-presets">
                      {[
                        "#ae8745",
                        "#2e6a59",
                        "#545ab5",
                        "#334b78",
                        "#a46364",
                        "#326b76",
                      ].map((c) => (
                        <button
                          key={c}
                          className={fields.accent === c ? "selected" : ""}
                          style={{ background: c }}
                          aria-label={`Use accent ${c}`}
                          aria-pressed={fields.accent === c}
                          onClick={() => update("accent", c)}
                        >
                          {fields.accent === c && <Check size={13} />}
                        </button>
                      ))}
                    </div>
                    <label>
                      Typography
                      <select
                        value={fields.font}
                        onChange={(e) =>
                          update("font", e.target.value as "serif" | "sans")
                        }
                      >
                        <option value="serif">Classic serif · Georgia</option>
                        <option value="sans">Modern sans · Arial</option>
                      </select>
                    </label>
                    <label className="logo-upload">
                      <span className="label-text">Institution logo</span>
                      {fields.logo ? (
                        <>
                          <img
                            src={fields.logo}
                            alt="Uploaded institution logo"
                          />
                          <span>Replace logo</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus size={27} />
                          <b>Add your institution’s mark</b>
                          <span>Choose a PNG or JPEG · up to 2 MB</span>
                        </>
                      )}
                      <input
                        aria-label="Upload institution logo"
                        type="file"
                        accept="image/png,image/jpeg"
                        onChange={(e) => {
                          void importLogo(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {fields.logo && (
                      <button
                        className="remove-logo"
                        onClick={() => update("logo", "")}
                      >
                        <Trash2 size={13} />
                        Remove logo
                      </button>
                    )}
                    <div className="design-note">
                      <ShieldCheck size={17} />
                      <p>
                        Designed to print beautifully.
                        <small>
                          Original templates, local fonts and high-resolution A4
                          output. Your certificate stays on your device.
                        </small>
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="certificate-form">
                    <div className="bulk-intro">
                      <span>
                        <UsersIcon />
                      </span>
                      <h3>One design. Many milestones.</h3>
                      <p>
                        Personalize a certificate for every recipient, all in
                        one PDF.
                      </p>
                    </div>
                    <button
                      className="button csv-sample"
                      onClick={() =>
                        downloadFile(
                          new Blob(
                            [
                              "\ufeffname,course\r\nAlexandra Morgan,Creative Design\r\nDaniel Perera,Creative Design\r\n",
                            ],
                            { type: "text/csv;charset=utf-8" },
                          ),
                          "certificate-recipients.csv",
                        )
                      }
                    >
                      <ArrowDownToLine size={14} />
                      Download sample CSV
                    </button>
                    <label className="csv-upload">
                      <Upload size={25} />
                      <b>{csvName || "Bring your recipient list"}</b>
                      <span>Choose CSV · up to 100 recipients · 1 MB</span>
                      <input
                        aria-label="Import recipient CSV"
                        type="file"
                        accept=".csv,text/csv"
                        onChange={(e) => {
                          void importCsv(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {recipients.length > 0 && (
                      <>
                        <div className="bulk-success">
                          <CheckCheck size={17} />
                          {recipients.length} recipients ready
                          <button
                            aria-label="Remove recipient list"
                            onClick={() => {
                              setRecipients([]);
                              setCsvName("");
                              setRecipientIndex(0);
                            }}
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <div className="recipient-list">
                          {recipients.map((r, i) => (
                            <button
                              key={i}
                              onClick={() => setRecipientIndex(i)}
                              className={recipientIndex === i ? "active" : ""}
                            >
                              <small>{String(i + 1).padStart(2, "0")}</small>
                              <span>
                                {r.name}
                                <small>
                                  {r.course ||
                                    fields.course ||
                                    "Uses certificate course"}
                                </small>
                              </span>
                              <ChevronRight size={13} />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    <p className="bulk-note">
                      Required column: <code>name</code>. Optional:{" "}
                      <code>course</code>. Certificate numbers append -001,
                      -002… to your base number. Review every recipient before
                      printing.
                    </p>
                  </div>
                )}
              </fieldset>
              <div className="controls-footnote">
                <ShieldCheck size={13} />
                Saved locally. Never uploaded.
              </div>
            </aside>
          </div>
          {busy && (
            <div className="export-progress" role="status">
              <LoaderCircle className="spin" size={17} />
              <div>
                <b>Preparing your certificates</b>
                <small>
                  {progress} of {recipients.length || 1} pages · keep this
                  workspace open
                </small>
              </div>
              <button onClick={() => cancelRef.current?.abort()}>
                Cancel export
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="studio-page-heading">
            <div>
              <div className="eyebrow">DESIGN & CREATE</div>
              <h1>
                Certificate Studio<span className="heading-dot">.</span>
              </h1>
              <p>
                Extraordinary moments deserve more than ordinary certificates.
              </p>
            </div>
            <button
              className="studio-primary"
              onClick={() => {
                if (dirty || savedId) setEditing(true);
                else openTemplate(templates[0]);
              }}
            >
              <Plus size={17} />
              {dirty || savedId ? "Continue editing" : "Create certificate"}
            </button>
          </div>
          <section className="certificate-hero">
            <div className="hero-copy">
              <span className="hero-label">
                <span />
                CRAFTED FOR MEANINGFUL MOMENTS
              </span>
              <h2>
                Make achievement
                <br />a little more <em>memorable.</em>
              </h2>
              <p>
                Beautiful starting points. Your personal touch.
                <br />
                Certificates they’ll be proud to keep.
              </p>
              <button onClick={() => openTemplate(templates[0])}>
                Create something special
                <ArrowRight size={15} />
              </button>
              <div className="hero-features">
                <span>
                  <ShieldCheck size={13} />
                  Print-ready A4
                </span>
                <span>
                  <Palette size={13} />
                  Fully personalizable
                </span>
                <span>
                  <CheckCheck size={13} />
                  Bulk PDF export
                </span>
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="hero-certificate-back" />
              <div className="hero-certificate">
                <CertificateArtwork
                  template={templates[0]}
                  fields={{ ...sample, accent: templates[0].color }}
                />
              </div>
              <div className="hero-stamp">
                <Award size={22} />
                <span>
                  A moment worth<small>celebrating.</small>
                </span>
              </div>
              <span className="hero-art-caption">
                THE HERITAGE COLLECTION · TEMPLATE PREVIEW
              </span>
            </div>
          </section>
          <div className="studio-library-tabs">
            <div>
              {(
                [
                  [
                    "templates",
                    "Template library",
                    LayoutGrid,
                    templates.length,
                  ],
                  ["saved", "Saved designs", FolderHeart, saved.length],
                  ["favorites", "Favorites", Heart, favorites.length],
                ] as const
              ).map(([key, label, Icon, count]) => (
                <button
                  key={key}
                  className={tab === key ? "active" : ""}
                  onClick={() => {
                    setTab(key);
                    setCategory("All templates");
                  }}
                >
                  <Icon size={15} />
                  {label}
                  <small>{count}</small>
                </button>
              ))}
            </div>
            <span>
              <span className="dot" />
              Works beautifully offline
            </span>
          </div>
          <div className="studio-library-layout">
            <aside className="certificate-categories">
              <p>FIND YOUR OCCASION</p>
              {categories.map((name, i) => (
                <button
                  key={name}
                  className={category === name ? "active" : ""}
                  onClick={() => {
                    setCategory(name);
                    if (tab === "saved") setTab("templates");
                  }}
                >
                  {i === 0 ? (
                    <LayoutGrid size={15} />
                  ) : i === 1 ? (
                    <BookOpen size={15} />
                  ) : (
                    <Award size={15} />
                  )}
                  <span>{name}</span>
                  <small>
                    {i === 0
                      ? templates.length
                      : templates.filter((t) => t.category === name).length}
                  </small>
                </button>
              ))}
              <div className="category-tip">
                <Sparkles size={19} />
                <b>Your design. Your story.</b>
                <p>
                  Every template is an original starting point. Add your own
                  words, colors and identity.
                </p>
                <span>BUILT BY KIVO TECHNOLOGIES</span>
              </div>
            </aside>
            <section className="certificate-library">
              <div className="library-heading">
                <div>
                  <h2>
                    {tab === "saved"
                      ? "Made by you"
                      : tab === "favorites"
                        ? "Your favorites"
                        : category === "All templates"
                          ? "A beautiful place to begin"
                          : `${category} certificates`}
                  </h2>
                  <p>
                    {tab === "saved"
                      ? "Pick up right where inspiration left off."
                      : "Choose a design. Add your details. Make it theirs."}
                  </p>
                </div>
                <label className="template-search">
                  <Search size={15} />
                  <input
                    aria-label="Search certificate templates"
                    placeholder="Find your perfect template..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button
                      aria-label="Clear template search"
                      onClick={() => setQuery("")}
                    >
                      <X size={13} />
                    </button>
                  )}
                </label>
              </div>
              <div className="library-results">
                <span>
                  {tab === "saved" ? filteredSaved.length : filtered.length}{" "}
                  {tab === "saved" ? "saved designs" : "original templates"}
                </span>
                <span>
                  A4 landscape
                  <ChevronRight size={11} />
                  Personalizable
                </span>
              </div>
              <div className="certificate-template-grid">
                {tab === "saved"
                  ? filteredSaved.map((design) => {
                      const t = templates.find(
                        (t) => t.id === design.templateId,
                      )!;
                      return (
                        <article
                          className="certificate-template-card"
                          key={design.id}
                        >
                          <button
                            className="template-artwork"
                            onClick={() => openSaved(design)}
                            aria-label={`Open saved design ${design.fields.recipient || t.name}`}
                          >
                            <CertificateArtwork
                              template={t}
                              fields={design.fields}
                            />
                            <span className="template-open">
                              Continue editing
                              <ArrowRight size={14} />
                            </span>
                          </button>
                          <div className="template-card-details">
                            <div>
                              <span className="template-category">
                                SAVED DESIGN
                              </span>
                              <h3>
                                {design.fields.recipient ||
                                  "Untitled certificate"}
                              </h3>
                              <p>
                                {t.name} ·{" "}
                                {new Date(design.savedAt).toLocaleDateString(
                                  "en-GB",
                                )}
                              </p>
                            </div>
                            <button
                              className="template-favorite"
                              aria-label={`Delete saved design ${design.fields.recipient || t.name}`}
                              onClick={() => deleteSaved(design)}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </article>
                      );
                    })
                  : filtered.map((t) => (
                      <article className="certificate-template-card" key={t.id}>
                        <div className="template-thumbnail">
                          <button
                            className="template-artwork"
                            onClick={() => openTemplate(t)}
                            aria-label={`Use ${t.name} template`}
                          >
                            <CertificateArtwork
                              template={t}
                              fields={{
                                ...sample,
                                ...{
                                  title: initialFields(t).title,
                                  accent: t.color,
                                },
                              }}
                            />
                            <span className="template-open">
                              Make it yours
                              <ArrowRight size={14} />
                            </span>
                          </button>
                          {t.tag && (
                            <span
                              className={`template-tag ${t.tag === "POPULAR" ? "popular" : ""}`}
                            >
                              <Sparkles size={10} />
                              {t.tag}
                            </span>
                          )}
                          <button
                            className={`template-heart ${favorites.includes(t.id) ? "is-favorite" : ""}`}
                            onClick={() => toggleFavorite(t.id)}
                            aria-label={`${favorites.includes(t.id) ? "Unfavorite" : "Favorite"} ${t.name}`}
                            aria-pressed={favorites.includes(t.id)}
                          >
                            <Heart
                              size={15}
                              fill={
                                favorites.includes(t.id)
                                  ? "currentColor"
                                  : "none"
                              }
                            />
                          </button>
                        </div>
                        <div className="template-card-details">
                          <div>
                            <span className="template-category">
                              {t.category}
                            </span>
                            <h3>{t.name}</h3>
                            <p>{t.description}</p>
                          </div>
                          <button
                            className="template-use"
                            onClick={() => openTemplate(t)}
                            aria-label={`Customize ${t.name}`}
                          >
                            <ArrowRight size={17} />
                          </button>
                        </div>
                        <div className="template-card-footer">
                          <span>
                            <i style={{ background: t.color }} />
                            <i style={{ background: t.background }} />
                            <i style={{ background: "#313b43" }} />
                          </span>
                          <small>A4 · LANDSCAPE</small>
                          <span>Original design</span>
                        </div>
                      </article>
                    ))}
              </div>
              {(tab === "saved" ? !filteredSaved.length : !filtered.length) && (
                <div className="studio-library-empty">
                  <FolderHeart size={34} />
                  <h3>
                    {query || search
                      ? "No designs found"
                      : tab === "favorites"
                        ? "Keep your favorites close"
                        : "Your next great design starts here"}
                  </h3>
                  <p>
                    {query || search
                      ? "Try another search or occasion."
                      : tab === "favorites"
                        ? "Tap the heart on any template to save a little inspiration."
                        : "Personalize a template and save it to continue later."}
                  </p>
                  <button
                    className="button"
                    onClick={() => {
                      setTab("templates");
                      setCategory("All templates");
                      setQuery("");
                    }}
                  >
                    Browse templates
                    <ArrowRight size={14} />
                  </button>
                </div>
              )}
              <div className="library-help">
                <span className="library-help-icon">
                  <FileSpreadsheet size={20} />
                </span>
                <div>
                  <b>A whole class. One beautiful design.</b>
                  <p>
                    Import a recipient CSV in the editor and export personalized
                    certificates together.
                  </p>
                </div>
                <button
                  onClick={() => {
                    openTemplate(templates[0]);
                    setPanel("bulk");
                  }}
                >
                  Try bulk create
                  <ArrowRight size={14} />
                </button>
              </div>
            </section>
          </div>
        </>
      )}
      <footer className="studio-footer">
        <span>
          <Award size={14} />
          Thoughtfully designed. Proudly awarded.
        </span>
        <span>
          PrintFlow AI · Built by <b>Kivo Technologies</b>
        </span>
      </footer>
    </main>
  );
}
function UsersIcon() {
  return <FileSpreadsheet size={25} />;
}
