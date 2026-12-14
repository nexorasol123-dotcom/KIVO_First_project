import { dataUrlBlob } from "../design/files";
import { useEffect, useMemo, useRef, useState } from "react";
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
  localizedFields,
  loadDesigns,
  parseRecipients,
  templates,
  validFields,
  type CertificateFields,
  type CertificateTemplate,
  type Recipient,
  type SavedDesign,
} from "./model";
import { createCertificatePdf, certificatePng, downloadFile } from "./export";
import {
  InteractivePreview,
  type ElementInspection,
} from "./InteractivePreview";
import { LayoutControls } from "./LayoutControls";
import { SignatureControls } from "./SignatureControls";
import { readSignature } from "./signatures";
import { useHistoryState } from "../design/useHistoryState";
import type { ElementId, ElementLayout } from "./layout";
import "./certificates.css";
import "./editing.css";

const sample = {
  ...initialFields(templates[0]),
  recipient: "Alexandra Morgan",
  organization: "YOUR INSTITUTION",
  course: "Creative Design & Innovation",
  signatory: "Emma Williams",
  role: "Program Director",
};
function templatePreviewFields(t: CertificateTemplate) {
  return t.language === "si"
    ? {
        ...initialFields(t),
        recipient: "නදීෂා පෙරේරා",
        organization: "ඔබේ අධ්‍යාපන ආයතනය",
        course: "නායකත්ව හා කුසලතා සංවර්ධනය",
        signatory: "කමල් පෙරේරා",
        role: "වැඩසටහන් අධ්‍යක්ෂ",
      }
    : {
        ...initialFields(t),
        recipient: sample.recipient,
        organization: sample.organization,
        course: sample.course,
        signatory: sample.signatory,
        role: sample.role,
      };
}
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
function recoverDraft() {
  try {
    const value = JSON.parse(
      localStorage.getItem("printflow-certificate-autosave") || "null",
    );
    const template = templates.find((t) => t.id === value?.templateId);
    if (template && validFields(value.fields))
      return { template, fields: value.fields as CertificateFields };
  } catch {
    /* A broken recovery record never replaces explicit saved designs. */
  }
  return null;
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
  const [languageFilter, setLanguageFilter] = useState<"all" | "si" | "en">(
    "all",
  );
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([
      document.fonts.load('20px "Noto Sans Sinhala"'),
      document.fonts.load('40px "Great Vibes"'),
      document.fonts.load('24px "Abhaya Libre"'),
    ]).then(() => {
      if (active) setFontsReady(true);
    });
    return () => {
      active = false;
    };
  }, []);
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(loadFavorites);
  const [saved, setSaved] = useState(loadDesigns);
  const [recovered] = useState(recoverDraft);
  const [template, setTemplate] = useState(recovered?.template || templates[0]);
  const [fields, setFields, history] = useHistoryState(
    () => recovered?.fields || initialFields(templates[0]),
  );
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(!!recovered);
  const [savedId, setSavedId] = useState("");
  const [panel, setPanel] = useState<"content" | "design" | "bulk">("content");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientIndex, setRecipientIndex] = useState(0);
  const [csvName, setCsvName] = useState("");
  const [busy, setBusy] = useState(false);
  const [exportFormat, setExportFormat] = useState<"pdf" | "png" | "jpeg">(
    "pdf",
  );
  const [printApproved, setPrintApproved] = useState(false);
  useEffect(() => setPrintApproved(false), [fields, recipients]);
  const [imageBusy, setImageBusy] = useState(false);
  const editorBusy = busy || imageBusy;
  const [selectedElement, setSelectedElement] = useState<ElementId | null>(
    null,
  );
  const [inspection, setInspection] = useState<ElementInspection | null>(null);
  const [availableElements, setAvailableElements] = useState<ElementId[]>([]);
  const si = fields.language === "si";
  const l = (en: string, sinhala: string) => (si ? sinhala : en);
  const orientation =
    template.orientation === "portrait" ? "portrait" : "landscape";
  const [progress, setProgress] = useState(0);
  const [issue, setIssue] = useState("");
  useEffect(() => {
    if (!editing) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          "printflow-certificate-autosave",
          JSON.stringify({ templateId: template.id, fields }),
        );
      } catch {
        setIssue(
          "Autosave storage is full. Export or save a backup before leaving.",
        );
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [editing, fields, template.id]);
  const cancelRef = useRef<AbortController | null>(null);
  const filtered = templates.filter(
    (t) =>
      (category === "All templates" || t.category === category) &&
      (languageFilter === "all" || (t.language || "en") === languageFilter) &&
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
    if (editorBusy) return;
    if (
      dirty &&
      (!recovered || editing) &&
      !window.confirm(
        "Discard the unsaved certificate changes and start a new design?",
      )
    )
      return;
    setTemplate(next);
    setFields(initialFields(next));
    history.clear();
    setSelectedElement(null);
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
      (!recovered || editing) &&
      !window.confirm("Discard unsaved changes and open this saved design?")
    )
      return;
    setTemplate(templates.find((t) => t.id === design.templateId)!);
    setFields({ ...design.fields });
    history.clear();
    setSelectedElement(null);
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
        "Could not save this design. Device storage may be full; try removing a logo/signature image or deleting an older design.",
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
    setImageBusy(true);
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
    } finally {
      setImageBusy(false);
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
  async function exportPdf(print = false) {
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
      if (!print && exportFormat !== "pdf" && !recipients.length) {
        const image = await certificatePng(template, fields, exportFormat);
        downloadFile(
          dataUrlBlob(image),
          `certificate.${exportFormat === "jpeg" ? "jpg" : exportFormat}`,
        );
        notify("Certificate image exported.");
        return;
      }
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
      if (print) {
        if (!printApproved) throw new Error("Operator approval is required.");
        if (!window.printflow?.printPdf)
          throw new Error(
            "Open the desktop app for print preview, or download and print the PDF at actual size.",
          );
        await window.printflow.printPdf(Array.from(bytes));
        setPrintApproved(false);
        notify("Approved certificate PDF opened in print preview.");
        return;
      }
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
  function editLayout(id: ElementId, patch: ElementLayout) {
    setFields((f) => ({
      ...f,
      layout: { ...f.layout, [id]: { ...f.layout[id], ...patch } },
    }));
    setDirty(true);
    setIssue("");
  }
  function resetLayout(id?: ElementId) {
    if (
      !id &&
      !window.confirm(
        "Reset all element positions, font sizes and image sizes to the template defaults?",
      )
    )
      return;
    setFields((f) => {
      const layout = { ...f.layout };
      if (id) delete layout[id];
      return { ...f, layout: id ? layout : {} };
    });
    setDirty(true);
  }
  async function importSignature(
    key: "signature" | "signature2",
    file: File,
    removePaper: boolean,
  ) {
    setImageBusy(true);
    setIssue("");
    try {
      const png = await readSignature(file, removePaper);
      update(key, png);
      setSelectedElement(key);
      notify(
        removePaper
          ? "Signature extracted, background removed and empty space cropped."
          : file.type === "image/jpeg"
            ? "JPG signature converted to PNG and added."
            : "PNG signature added with transparency preserved.",
      );
    } catch (error) {
      setIssue(
        error instanceof Error
          ? error.message
          : "Could not read this signature image.",
      );
    } finally {
      setImageBusy(false);
    }
  }
  const previewFields = useMemo(
    () =>
      recipients.length
        ? {
            ...fields,
            recipient: recipients[recipientIndex].name,
            course: recipients[recipientIndex].course || fields.course,
            serial: `${fields.serial}-${String(recipientIndex + 1).padStart(3, "0")}`,
          }
        : fields,
    [fields, recipients, recipientIndex],
  );
  return (
    <main
      className="certificate-studio"
      id="certificates"
      data-fonts-ready={fontsReady}
    >
      {editing ? (
        <>
          <div className="studio-editor-heading">
            <div>
              <button
                className="studio-back"
                onClick={() => setEditing(false)}
                disabled={editorBusy}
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
                · A4 {orientation}
              </p>
            </div>
            <div className="studio-heading-buttons">
              <select
                aria-label="Certificate export format"
                value={exportFormat}
                onChange={(e) =>
                  setExportFormat(e.target.value as typeof exportFormat)
                }
              >
                <option value="pdf">PDF</option>
                <option value="png">PNG</option>
                <option value="jpeg">JPG</option>
              </select>
              <button
                className="button"
                aria-label="Undo certificate change"
                disabled={!history.canUndo || editorBusy}
                onClick={() => {
                  history.undo();
                  setDirty(true);
                }}
              >
                Undo
              </button>
              <button
                className="button"
                aria-label="Redo certificate change"
                disabled={!history.canRedo || editorBusy}
                onClick={() => {
                  history.redo();
                  setDirty(true);
                }}
              >
                Redo
              </button>
              <button
                className="button"
                onClick={saveDesign}
                disabled={editorBusy}
              >
                <Save size={15} />
                Save design
              </button>
              <button
                className="studio-primary"
                onClick={() => void exportPdf()}
                disabled={editorBusy}
              >
                {busy ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <ArrowDownToLine size={16} />
                )}{" "}
                {busy
                  ? `Preparing ${progress}/${recipients.length || 1}`
                  : `Export ${recipients.length ? `${recipients.length} certificates` : exportFormat.toUpperCase()}`}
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
                  {orientation === "portrait" ? "210 × 297 mm" : "297 × 210 mm"}
                </span>
              </div>
              <LayoutControls
                available={availableElements}
                selected={selectedElement}
                onSelect={setSelectedElement}
                layout={fields.layout}
                onEdit={editLayout}
                onReset={resetLayout}
                inspection={inspection}
                portrait={orientation === "portrait"}
                si={si}
                disabled={editorBusy}
              />
              <InteractivePreview
                onAvailable={setAvailableElements}
                template={template}
                fields={previewFields}
                selected={selectedElement}
                onSelect={setSelectedElement}
                onEdit={editLayout}
                onInspect={setInspection}
                disabled={editorBusy}
                ready={fontsReady}
              />
              <div className="preview-bottom">
                <span>
                  <ShieldCheck size={14} />
                  300 DPI export · A4 {orientation}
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
              {si && (
                <div className="sinhala-typing-help">
                  <b>සිංහල Unicode typing</b>
                  <p>
                    Helakuru හෝ Windows Sinhala Wijesekara යතුරුපුවරුවෙන් සෘජුව
                    type කරන්න. නැතිනම් Unicode පෙළ paste කරන්න.
                  </p>
                  <small>
                    Abhaya Libre: සාම්ප්‍රදායික පෙනුම · Noto Sans Sinhala: නවීන
                    පෙනුම. FM/DL legacy පෙළ පළමුව Unicode බවට හරවන්න.
                  </small>
                  <span>ශ්‍රී · ක්‍රම · ශිෂ්‍ය · ප්‍රධාන</span>
                </div>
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
            <aside
              className={`certificate-controls ${si ? "is-sinhala" : ""}`}
              lang={fields.language}
            >
              <div className="controls-heading">
                <SlidersHorizontal size={17} />
                <h2>{l("Make it yours", "ඔබට අවශ්‍ය ලෙස සකසන්න")}</h2>
              </div>
              <label className="certificate-language">
                Certificate language / සහතිකයේ භාෂාව
                <select
                  aria-label="Certificate language"
                  value={fields.language}
                  disabled={editorBusy}
                  onChange={(e) => {
                    setFields((f) => ({
                      ...f,
                      ...localizedFields(
                        e.target.value as "en" | "si",
                        template.category,
                      ),
                    }));
                    setDirty(true);
                    setIssue("");
                  }}
                >
                  <option value="en">English</option>
                  <option value="si">සිංහල — Sinhala</option>
                </select>
                <small>
                  {l(
                    "Applies language defaults to headings and labels. Names and details stay as entered.",
                    "ශීර්ෂ සහ ලේබල් සඳහා සිංහල පෙළ යෙදේ. ඇතුළත් කළ නම් සහ විස්තර වෙනස් නොවේ.",
                  )}
                </small>
              </label>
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
                      ? l("Bulk create", "සමූහ නිර්මාණ")
                      : p === "content"
                        ? l("Content", "විස්තර")
                        : l("Design", "සැලසුම")}
                  </button>
                ))}
              </div>
              <fieldset disabled={editorBusy} className="certificate-fieldset">
                {panel === "content" ? (
                  <div className="certificate-form">
                    <div className="form-section-title">
                      {l("THE DETAILS THAT MATTER", "සහතිකයේ විස්තර")}
                    </div>
                    {(
                      [
                        [
                          "recipient",
                          l("Recipient name", "සහතිකලාභියාගේ නම"),
                          l("e.g. Alexandra Morgan", "උදා: නදීෂා පෙරේරා"),
                          100,
                        ],
                        [
                          "organization",
                          l("Institution / organization", "ආයතනයේ / පාසලේ නම"),
                          l("Your institution name", "ඔබේ ආයතනයේ නම"),
                          100,
                        ],
                        [
                          "course",
                          l("Course / achievement", "පාඨමාලාව / ජයග්‍රහණය"),
                          l(
                            "e.g. Graphic Design Fundamentals",
                            "උදා: නායකත්ව පුහුණු වැඩසටහන",
                          ),
                          140,
                        ],
                        [
                          "heading",
                          l("Certificate heading", "සහතිකයේ ප්‍රධාන ශීර්ෂය"),
                          l("CERTIFICATE", "සහතික පත්‍රය"),
                          80,
                        ],
                        [
                          "title",
                          l("Certificate subtitle", "සහතිකයේ උපශීර්ෂය"),
                          l("OF COMPLETION", "පාඨමාලා සම්පූර්ණ කිරීම"),
                          100,
                        ],
                        [
                          "presentation",
                          l("Presentation line", "පිරිනැමීමේ පෙළ"),
                          "",
                          160,
                        ],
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
                      {l("Recognition message", "සහතිකයේ විස්තරාත්මක පෙළ")}
                      <textarea
                        aria-label={l(
                          "Recognition message",
                          "සහතිකයේ විස්තරාත්මක පෙළ",
                        )}
                        aria-describedby="certificate-message-count"
                        value={fields.message}
                        maxLength={700}
                        rows={3}
                        onChange={(e) => update("message", e.target.value)}
                      />
                      <small id="certificate-message-count">
                        {fields.message.length}/700 {l("characters", "අක්ෂර")}
                      </small>
                    </label>
                    <div className="form-pair">
                      <label>
                        {l("Issue date", "නිකුත් කළ දිනය")}
                        <input
                          type="date"
                          value={fields.date}
                          onChange={(e) => update("date", e.target.value)}
                        />
                      </label>
                      <label>
                        {l("Certificate number", "සහතික අංකය")}
                        <input
                          value={fields.serial}
                          maxLength={40}
                          onChange={(e) => update("serial", e.target.value)}
                        />
                      </label>
                    </div>
                    <label>
                      {l("Date caption", "දින ලේබලය")}
                      <input
                        value={fields.dateLabel}
                        maxLength={80}
                        onChange={(e) => update("dateLabel", e.target.value)}
                      />
                    </label>
                    <div className="form-section-title">
                      {l("SIGNED WITH PRIDE", "අත්සන් සහ තනතුරු")}
                    </div>
                    <label>
                      {l("Signatory name", "අත්සන්කරුගේ නම")}
                      <input
                        value={fields.signatory}
                        maxLength={80}
                        placeholder="e.g. Emma Williams"
                        onChange={(e) => update("signatory", e.target.value)}
                      />
                    </label>
                    <label>
                      {l("Signatory role", "අත්සන්කරුගේ තනතුර")}
                      <input
                        value={fields.role}
                        maxLength={80}
                        onChange={(e) => update("role", e.target.value)}
                      />
                    </label>
                    <label>
                      {l(
                        "Second signatory (optional)",
                        "දෙවන අත්සන්කරු (අත්‍යවශ්‍ය නොවේ)",
                      )}
                      <input
                        value={fields.signatory2}
                        maxLength={80}
                        onChange={(e) => update("signatory2", e.target.value)}
                      />
                    </label>
                    <label>
                      {l("Second signatory role", "දෙවන අත්සන්කරුගේ තනතුර")}
                      <input
                        value={fields.role2}
                        maxLength={80}
                        onChange={(e) => update("role2", e.target.value)}
                      />
                    </label>
                    <label>
                      {l(
                        "Footer note (optional)",
                        "පහළ සටහන (අත්‍යවශ්‍ය නොවේ)",
                      )}
                      <input
                        value={fields.footer}
                        maxLength={180}
                        onChange={(e) => update("footer", e.target.value)}
                      />
                    </label>
                  </div>
                ) : panel === "design" ? (
                  <div className="certificate-form">
                    <div className="form-section-title">
                      A LITTLE PERSONALITY
                    </div>
                    <label>
                      <span>
                        <input
                          type="checkbox"
                          checked={printApproved}
                          onChange={(e) => setPrintApproved(e.target.checked)}
                        />{" "}
                        Operator approval: artwork and recipients checked
                      </span>
                    </label>
                    <button
                      className="button"
                      disabled={!printApproved || editorBusy}
                      onClick={() => void exportPdf(true)}
                    >
                      Open certificate print preview
                    </button>
                    <label>
                      Paper preset
                      <select
                        aria-label="Certificate paper size"
                        value=""
                        onChange={(e) => {
                          const [w, h] = e.target.value.split(",").map(Number);
                          if (w && h) {
                            setFields((f) => ({
                              ...f,
                              paperWidth: w,
                              paperHeight: h,
                            }));
                            setDirty(true);
                          }
                        }}
                      >
                        <option value="">A4 / custom dimensions</option>
                        <option value="297,210">A4 landscape</option>
                        <option value="210,297">A4 portrait</option>
                        <option value="420,297">A3 landscape</option>
                        <option value="297,420">A3 portrait</option>
                      </select>
                    </label>
                    <div className="form-pair">
                      <label>
                        Paper width (mm)
                        <input
                          type="number"
                          min="50"
                          max="1000"
                          value={
                            fields.paperWidth ||
                            (template.orientation === "portrait" ? 210 : 297)
                          }
                          onChange={(e) => {
                            const v = e.target.valueAsNumber;
                            if (v >= 50 && v <= 1000) update("paperWidth", v);
                          }}
                        />
                      </label>
                      <label>
                        Paper height (mm)
                        <input
                          type="number"
                          min="50"
                          max="1000"
                          value={
                            fields.paperHeight ||
                            (template.orientation === "portrait" ? 297 : 210)
                          }
                          onChange={(e) => {
                            const v = e.target.valueAsNumber;
                            if (v >= 50 && v <= 1000) update("paperHeight", v);
                          }}
                        />
                      </label>
                    </div>
                    <small>
                      The certificate fits proportionally on your custom sheet.
                      Move elements using the canvas controls.
                    </small>
                    <label>
                      <span>
                        <input
                          type="checkbox"
                          checked={!!fields.redSeal}
                          onChange={(e) => update("redSeal", e.target.checked)}
                        />{" "}
                        Add premium red seal
                      </span>
                    </label>
                    {fields.redSeal && (
                      <label>
                        Seal color
                        <input
                          type="color"
                          aria-label="Seal color"
                          value={fields.sealColor || "#c9152c"}
                          onChange={(e) => update("sealColor", e.target.value)}
                        />
                        <small>
                          Select the seal on the canvas to move, resize, rotate
                          or hide it.
                        </small>
                      </label>
                    )}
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
                      {l("Typography", "අක්ෂර රටාව")}
                      <select
                        value={fields.font}
                        aria-label={l("Certificate font", "සහතිකයේ අක්ෂර රටාව")}
                        onChange={(e) =>
                          update(
                            "font",
                            e.target.value as CertificateFields["font"],
                          )
                        }
                      >
                        <option value="serif">Classic serif · Georgia</option>
                        <option value="sans">Modern sans · Arial</option>
                        <option value="sinhala">
                          සිංහල · Noto Sans Sinhala
                        </option>
                        <option value="abhaya">
                          අභය ලිබ්‍රේ · Abhaya Libre (Sinhala serif)
                        </option>
                        <option value="script">
                          Elegant script · Great Vibes
                        </option>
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
                    <label className="logo-size-control">
                      {l("Logo size", "ලාංඡනයේ ප්‍රමාණය")}
                      <div>
                        <input
                          aria-label="Logo size percent"
                          type="range"
                          min="20"
                          max="300"
                          step="5"
                          value={Math.round(
                            (fields.layout.logo?.scale || 1) * 100,
                          )}
                          onChange={(e) =>
                            editLayout("logo", {
                              scale: Number(e.target.value) / 100,
                            })
                          }
                        />
                        <span>
                          {Math.round((fields.layout.logo?.scale || 1) * 100)}%
                        </span>
                      </div>
                    </label>
                    <SignatureControls
                      fields={fields}
                      onImport={(key, file, remove) =>
                        void importSignature(key, file, remove)
                      }
                      onRemove={(key) => update(key, "")}
                      onEdit={editLayout}
                      disabled={editorBusy}
                      loading={imageBusy}
                    />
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
                              si
                                ? "\ufeffනම,පාඨමාලාව\r\nනදීෂා පෙරේරා,නායකත්ව පුහුණුව\r\nකසුන් සිල්වා,නායකත්ව පුහුණුව\r\n"
                                : "\ufeffname,course\r\nAlexandra Morgan,Creative Design\r\nDaniel Perera,Creative Design\r\n",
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
                {templates[0].name.toUpperCase()} COLLECTION · TEMPLATE PREVIEW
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
              {tab !== "saved" && (
                <div className="template-language-filter">
                  <span>Template language</span>
                  <div>
                    {(
                      [
                        ["all", "All designs"],
                        ["si", "සිංහල"],
                        ["en", "English"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        className={languageFilter === value ? "active" : ""}
                        onClick={() => setLanguageFilter(value)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <small>Every design can be personalized in Sinhala.</small>
                </div>
              )}
              <div className="library-results">
                <span>
                  {tab === "saved" ? filteredSaved.length : filtered.length}{" "}
                  {tab === "saved" ? "saved designs" : "original templates"}
                </span>
                <span>
                  A4 · Portrait & landscape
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
                              fields={templatePreviewFields(t)}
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
                          <small>
                            A4 · {(t.orientation || "landscape").toUpperCase()}
                          </small>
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
