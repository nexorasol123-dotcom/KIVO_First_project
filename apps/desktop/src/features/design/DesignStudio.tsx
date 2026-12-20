import { dataUrlBlob } from "./files";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Download,
  ImagePlus,
  Layers,
  LockKeyhole,
  Plus,
  Redo2,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  WandSparkles,
} from "lucide-react";
import { DesignViewport } from "./DesignViewport";
import { DesignArtwork } from "./Artwork";
import { PromotionTools, AdvancedNodeControls } from "./PromotionTools";
import {
  blank,
  discount,
  fonts,
  node,
  resizeDocument,
  toPixels,
  uid,
  validDocument,
  type DesignDocument,
  type DesignNode,
  type StudioKind,
  type Unit,
} from "./model";
import { calendarTemplate, promotionTemplate, templateList } from "./templates";
import { deleteProject, loadProjects, saveProject } from "./storage";
import { exportDesign, downloadFile } from "./export";
import { generateCaption, tones } from "./captions";
import { CaptionChoices } from "./CaptionChoices";
import { PromotionLooks } from "./PromotionLooks";
import { BackgroundEditor } from "./BackgroundEditor";
import { parseHolidays } from "./calendar";
import type { ElementLayout } from "../certificates/layout";
import "../certificates/certificates.css";
import "../certificates/editing.css";
import "./studio.css";

const presets = [
  ["Facebook / Instagram square", 1080, 1080],
  ["Facebook cover", 820, 312],
  ["Instagram portrait", 1080, 1350],
  ["Story / WhatsApp status", 1080, 1920],
  ["A3 portrait", (297 / 25.4) * 96, (420 / 25.4) * 96],
  ["A3 landscape", (420 / 25.4) * 96, (297 / 25.4) * 96],
  ["A4 portrait", (210 / 25.4) * 96, (297 / 25.4) * 96],
  ["A4 landscape", (297 / 25.4) * 96, (210 / 25.4) * 96],
  ["A5 portrait", (148 / 25.4) * 96, (210 / 25.4) * 96],
  ["A5 landscape", (210 / 25.4) * 96, (148 / 25.4) * 96],
  ["A6 portrait", (105 / 25.4) * 96, (148 / 25.4) * 96],
  ["A6 landscape", (148 / 25.4) * 96, (105 / 25.4) * 96],
] as const;
const noop = () => {};
export default function DesignStudio({
  kind,
  search = "",
  notify,
}: {
  kind: StudioKind;
  search?: string;
  notify: (message: string) => void;
}) {
  const [doc, setDoc] = useState<DesignDocument>(() => blank(kind)),
    [editing, setEditing] = useState(false),
    [projects, setProjects] = useState<DesignDocument[]>([]),
    [category, setCategory] = useState("All"),
    [tab, setTab] = useState("Templates");
  const [page, setPage] = useState(0),
    [selected, setSelected] = useState<string | null>(null),
    [multi, setMulti] = useState<string[]>([]),
    [zoom, setZoom] = useState(100),
    [grid, setGrid] = useState(false),
    [guides, setGuides] = useState(true);
  const [busy, setBusy] = useState(""),
    [issue, setIssue] = useState(""),
    [savedStatus, setSavedStatus] = useState(""),
    [format, setFormat] = useState<"png" | "jpeg" | "pdf">("pdf"),
    [allPages, setAllPages] = useState(true),
    [printApproval, setPrintApproval] = useState(false);
  const [unit, setUnit] = useState<Unit>("px"),
    [customW, setCustomW] = useState("1080"),
    [customH, setCustomH] = useState("1080"),
    [scaleResize, setScaleResize] = useState(true);
  const [correcting, setCorrecting] = useState<string | null>(null),
    [tone, setTone] = useState("Professional"),
    [emoji, setEmoji] = useState(false),
    [ollamaModel, setOllamaModel] = useState("qwen2.5:3b"),
    [captionSource, setCaptionSource] = useState("");
  const [autoRemove, setAutoRemove] = useState(true);
  const history = useRef<DesignDocument[]>([]),
    future = useRef<DesignDocument[]>([]),
    checkpoint = useRef(0),
    [historyVersion, setHistoryVersion] = useState(0),
    docRef = useRef(doc),
    editingRef = useRef(editing),
    upload = useRef<HTMLInputElement>(null),
    importFile = useRef<HTMLInputElement>(null),
    holidayFile = useRef<HTMLInputElement>(null),
    autosaveToken = useRef(0);
  docRef.current = doc;
  editingRef.current = editing;
  useEffect(() => setPrintApproval(false), [doc]);
  useEffect(
    () => () => {
      if (editingRef.current) void saveProject(docRef.current).catch(() => {});
    },
    [],
  );
  const [restoreId, setRestoreId] = useState("");
  useEffect(() => {
    let mounted = true;
    void loadProjects()
      .then((all) => {
        if (mounted) {
          setProjects(all);
          const recent = all.find((p) => p.kind === kind);
          if (recent) setRestoreId(recent.id);
        }
      })
      .catch(() => {
        if (mounted)
          setIssue(
            "Local projects could not be opened. JSON backups remain available.",
          );
      });
    return () => {
      mounted = false;
    };
  }, [kind]);
  const refresh = () =>
    void loadProjects()
      .then(setProjects)
      .catch((e) => setIssue(String(e)));
  useEffect(() => {
    if (!editing) return;
    const token = ++autosaveToken.current;
    setSavedStatus("Unsaved changes");
    const timer = setTimeout(() => {
      setSavedStatus("Saving…");
      void saveProject(doc)
        .then(() => {
          if (token === autosaveToken.current) setSavedStatus("Saved locally");
        })
        .catch((error) => {
          if (token === autosaveToken.current) {
            setSavedStatus("Save failed");
            setIssue(
              `Local save failed: ${String(error)}. Download a JSON backup.`,
            );
          }
        });
    }, 900);
    return () => clearTimeout(timer);
  }, [doc, editing]);
  function change(
    update: DesignDocument | ((d: DesignDocument) => DesignDocument),
    coalesce = false,
  ) {
    const old = docRef.current,
      next = typeof update === "function" ? update(old) : update;
    if (next === old) return;
    const now = Date.now();
    if (!coalesce || now - checkpoint.current > 550) {
      history.current = [...history.current.slice(-39), old];
      checkpoint.current = now;
    }
    future.current = [];
    docRef.current = next;
    setDoc(next);
    setHistoryVersion((v) => v + 1);
    setIssue("");
  }
  function undo() {
    const prev = history.current.pop();
    if (!prev) return;
    future.current.push(docRef.current);
    docRef.current = prev;
    setDoc(prev);
    setHistoryVersion((v) => v + 1);
  }
  function redo() {
    const next = future.current.pop();
    if (!next) return;
    history.current.push(docRef.current);
    docRef.current = next;
    setDoc(next);
    setHistoryVersion((v) => v + 1);
  }
  function open(d: DesignDocument) {
    const old = docRef.current;
    if (editingRef.current)
      void saveProject(old).catch((e) => setIssue(String(e)));
    history.current = [];
    future.current = [];
    checkpoint.current = 0;
    docRef.current = d;
    setDoc(d);
    setEditing(true);
    setPage(0);
    setCustomW(String(+d.width.toFixed(2)));
    setCustomH(String(+d.height.toFixed(2)));
    setUnit("px");
    setSelected(null);
    setMulti([]);
    setPrintApproval(false);
    setIssue("");
    setHistoryVersion((v) => v + 1);
  }
  const pageData = doc.pages[page] || doc.pages[0],
    nodes = pageData.nodes,
    current = nodes.find((n) => n.id === selected),
    ids = nodes.map((n) => n.id);
  const patch = (id: string, extra: Partial<DesignNode>, coalesce = false) =>
    change(
      (d) => ({
        ...d,
        pages: d.pages.map((p, i) =>
          i === page
            ? {
                ...p,
                nodes: p.nodes.map((n) =>
                  n.id === id ? { ...n, ...extra } : n,
                ),
              }
            : p,
        ),
      }),
      coalesce,
    );
  const set = (extra: Partial<DesignDocument>) =>
    change((d) => ({ ...d, ...extra }));
  function addNode(type: DesignNode["type"]) {
    const n = node(
      type,
      type === "text"
        ? "New text"
        : type === "month"
          ? "New month"
          : type === "image"
            ? "Image"
            : `${type} element`,
      doc.width * 0.2,
      doc.height * 0.3,
      doc.width * 0.4,
      type === "text" ? 80 : doc.height * 0.3,
      {
        fill: kind === "calendar" ? "#254e65" : "#ffd65a",
        text: type === "text" ? "Your text / ඔබේ පෙළ" : "",
        fontSize: 48,
        month: 0,
        dateSize: 24,
      },
    );
    change((d) => ({
      ...d,
      pages: d.pages.map((p, i) =>
        i === page ? { ...p, nodes: [...p.nodes, n] } : p,
      ),
    }));
    setSelected(n.id);
  }
  function editLayout(id: string, p: ElementLayout) {
    const n = docRef.current.pages[page].nodes.find((n) => n.id === id);
    if (!n || n.locked) return;
    if (p.scale !== undefined) {
      patch(
        id,
        {
          width: Math.max(4, n.width * p.scale),
          height: Math.max(4, n.height * p.scale),
          fontSize: n.fontSize * p.scale,
        },
        true,
      );
      return;
    }
    const x = p.x === undefined ? n.x : grid ? Math.round(p.x / 20) * 20 : p.x,
      y = p.y === undefined ? n.y : grid ? Math.round(p.y / 20) * 20 : p.y;
    const dx = x - n.x,
      dy = y - n.y;
    change(
      (d) => ({
        ...d,
        pages: d.pages.map((pg, i) =>
          i === page
            ? {
                ...pg,
                nodes: pg.nodes.map((other) =>
                  !other.locked &&
                  (other.id === id || (n.group && other.group === n.group))
                    ? { ...other, x: other.x + dx, y: other.y + dy }
                    : other,
                ),
              }
            : pg,
        ),
      }),
      true,
    );
  }
  const select = useCallback((id: string | null) => setSelected(id), []);
  const previewFields = useMemo(
    () => ({
      layout: Object.fromEntries(
        nodes.map((n) => [n.id, { x: n.x, y: n.y, scale: 1 }]),
      ),
    }),
    [nodes],
  );
  const artwork = useMemo(
    () => <DesignArtwork doc={doc} page={page} guides={guides} grid={grid} />,
    [doc, page, guides, grid],
  );
  const labels = useMemo(
    () =>
      Object.fromEntries(
        nodes.map((n) => [n.id, [n.name, n.name] as [string, string]]),
      ),
    [nodes],
  );
  const previewTemplate = useMemo(
    () => ({ orientation: doc.height > doc.width ? "portrait" : "landscape" }),
    [doc.height, doc.width],
  );
  // A resize gesture reports ratios relative to its initial shape. Keep that initial shape stable during the gesture.
  const resizeBase = useRef<{
    id: string;
    node: DesignNode;
    last: number;
  } | null>(null);
  function viewportEdit(id: string, p: ElementLayout) {
    if (p.scale !== undefined) {
      const now = Date.now(),
        n = docRef.current.pages[page].nodes.find((n) => n.id === id);
      if (!n || n.locked) return;
      if (
        !resizeBase.current ||
        resizeBase.current.id !== id ||
        now - resizeBase.current.last > 450
      )
        resizeBase.current = { id, node: n, last: now };
      const base = resizeBase.current.node;
      resizeBase.current.last = now;
      patch(
        id,
        {
          width: Math.max(4, base.width * p.scale),
          height: Math.max(4, base.height * p.scale),
          fontSize: base.fontSize * p.scale,
        },
        true,
      );
    } else {
      resizeBase.current = null;
      editLayout(id, p);
    }
  }
  function reorder(id: string, delta: number) {
    change((d) => ({
      ...d,
      pages: d.pages.map((p, i) => {
        if (i !== page) return p;
        const list = [...p.nodes],
          at = list.findIndex((n) => n.id === id),
          to = Math.max(0, Math.min(list.length - 1, at + delta));
        [list[at], list[to]] = [list[to], list[at]];
        return { ...p, nodes: list };
      }),
    }));
  }
  function duplicate() {
    if (!current) return;
    const copy = {
      ...current,
      id: uid(),
      name: `${current.name} copy`,
      x: current.x + 20,
      y: current.y + 20,
      group: undefined,
    };
    change((d) => ({
      ...d,
      pages: d.pages.map((p, i) =>
        i === page ? { ...p, nodes: [...p.nodes, copy] } : p,
      ),
    }));
    setSelected(copy.id);
  }
  function remove() {
    if (!current || current.locked) return;
    change((d) => ({
      ...d,
      pages: d.pages.map((p, i) =>
        i === page
          ? { ...p, nodes: p.nodes.filter((n) => n.id !== selected) }
          : p,
      ),
    }));
    setSelected(null);
  }
  function duplicateSelection() {
    const chosen = multi.length ? multi : selected ? [selected] : [];
    const copies = nodes
      .filter((n) => chosen.includes(n.id) && !n.locked)
      .map((n) => ({
        ...n,
        id: uid(),
        x: n.x + 24,
        y: n.y + 24,
        group: undefined,
        name: `${n.name.slice(0, 74)} copy`,
      }));
    if (!copies.length) return;
    change((d) => ({
      ...d,
      pages: d.pages.map((p, i) =>
        i === page ? { ...p, nodes: [...p.nodes, ...copies] } : p,
      ),
    }));
    setMulti(copies.map((n) => n.id));
    setSelected(copies[0].id);
  }
  function deleteSelection() {
    const chosen = multi.length ? multi : selected ? [selected] : [];
    change((d) => ({
      ...d,
      pages: d.pages.map((p, i) =>
        i === page
          ? {
              ...p,
              nodes: p.nodes.filter((n) => !chosen.includes(n.id) || n.locked),
            }
          : p,
      ),
    }));
    setMulti([]);
    setSelected(null);
  }
  async function uploadImage(file: File) {
    setBusy("Reading image…");
    setIssue("");
    const startedDoc = docRef.current.id,
      startedPage = page,
      target = current?.type === "image" ? current.id : null;
    try {
      const { readImage, removeBackground } = await import("./background");
      const original = await readImage(file);
      let src = original;
      if (kind === "promotion" && autoRemove)
        src = await removeBackground(original, setBusy);
      if (docRef.current.id !== startedDoc || page !== startedPage)
        throw new Error(
          "The design changed during processing. Upload again in the current design.",
        );
      if (target) patch(target, { src, original });
      else {
        const n = node(
          "image",
          "Uploaded image",
          doc.width * 0.25,
          doc.height * 0.3,
          doc.width * 0.5,
          doc.height * 0.4,
          { src, original, shadow: kind === "promotion" },
        );
        change((d) => ({
          ...d,
          pages: d.pages.map((p, i) =>
            i === startedPage ? { ...p, nodes: [...p.nodes, n] } : p,
          ),
        }));
        setSelected(n.id);
      }
      notify(
        kind === "promotion"
          ? "Product cutout added. Use Refine to correct edges."
          : "Photo added.",
      );
    } catch (error) {
      setIssue(String(error));
    } finally {
      setBusy("");
    }
  }
  async function doExport(print = false) {
    setBusy("Preparing export…");
    setIssue("");
    try {
      const pages = allPages ? doc.pages.map((_, i) => i) : [page],
        blob = await exportDesign(doc, print ? "pdf" : format, pages, setBusy);
      if (print) {
        if (!printApproval)
          throw new Error(
            "Operator approval is required before opening printing.",
          );
        if (!window.printflow?.printPdf)
          throw new Error(
            "Direct printing is available in the desktop app. Download the PDF and print at actual size.",
          );
        const bytes = new Uint8Array(await blob.arrayBuffer());
        await window.printflow.printPdf(Array.from(bytes));
        setPrintApproval(false);
        notify(
          "Print preview opened. Confirm the printer, page range and actual-size setting.",
        );
      } else
        downloadFile(
          blob,
          `${doc.name.replace(/[^\p{L}\p{N} -]/gu, "") || "design"}${format !== "pdf" ? `-page-${page + 1}` : ""}.${format === "jpeg" ? "jpg" : format}`,
        );
    } catch (error) {
      setIssue(String(error));
    } finally {
      setBusy("");
    }
  }
  async function captions() {
    setBusy("Generating bilingual captions…");
    try {
      const result = await generateCaption(doc.facts, tone, emoji, ollamaModel);
      set({ captions: result.text });
      setCaptionSource(result.source);
    } catch (error) {
      setIssue(String(error));
    } finally {
      setBusy("");
    }
  }
  async function back() {
    try {
      await saveProject(doc);
      refresh();
      setEditing(false);
    } catch (error) {
      setIssue(`Save failed: ${String(error)}. Download JSON before leaving.`);
    }
  }
  const correctNode = nodes.find((n) => n.id === correcting);
  const title =
    kind === "promotion"
      ? "Promotion & Discount Studio"
      : "Calendar Design Studio";
  const templates = templateList(kind).filter(
    (t) =>
      (category === "All" || category === t.category) &&
      `${t.name} ${t.category}`.toLowerCase().includes(search.toLowerCase()),
  );
  const numeric = (
    label: string,
    value: number,
    fn: (v: number) => void,
    min = -50000,
    max = 50000,
    step: number | "any" = "any",
  ) => (
    <label>
      {label}
      <input
        type="number"
        aria-label={label}
        value={Number(value.toFixed(2))}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          if (Number.isFinite(v) && v >= min && v <= max) fn(v);
        }}
      />
    </label>
  );
  void historyVersion;
  return (
    <main
      className="design-studio"
      data-studio={kind}
      onKeyDown={(e) => {
        if (
          !editing ||
          busy ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(
            (e.target as HTMLElement).tagName,
          ) ||
          (e.target as HTMLElement).isContentEditable
        )
          return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
          e.preventDefault();
          duplicateSelection();
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
          e.preventDefault();
          setMulti(
            nodes.filter((n) => !n.locked && !n.hidden).map((n) => n.id),
          );
        }
        if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          deleteSelection();
        }
        if (
          (e.ctrlKey || e.metaKey) &&
          !["INPUT", "TEXTAREA", "SELECT"].includes(
            (e.target as HTMLElement).tagName,
          )
        ) {
          if (e.key.toLowerCase() === "z") {
            e.preventDefault();
            if (e.shiftKey) redo();
            else undo();
          }
          if (e.key.toLowerCase() === "y") {
            e.preventDefault();
            redo();
          }
        }
      }}
    >
      <header className="studio-heading">
        <div>
          <span className="studio-eyebrow">
            KIVO TECHNOLOGIES · CREATIVE WORKSPACE
          </span>
          <h1>{title}</h1>
          <p>
            {kind === "promotion"
              ? "Make your next offer impossible to miss."
              : "A year worth making your own."}
          </p>
        </div>
        {editing ? (
          <button onClick={() => void back()} disabled={!!busy}>
            <ArrowLeft size={16} /> Library
          </button>
        ) : (
          <button className="primary" onClick={() => open(blank(kind))}>
            <Plus size={17} /> Create new design
          </button>
        )}
      </header>
      {issue && (
        <div className="studio-alert" role="alert">
          {issue}
          <button onClick={() => setIssue("")}>Dismiss</button>
        </div>
      )}
      {busy && (
        <div className="studio-progress" role="status">
          <span className="pulse" />
          {busy}
        </div>
      )}
      {!editing ? (
        <>
          <div className="studio-library-tabs">
            {["Templates", "Saved designs", "Recent projects"].map((t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => {
                  setTab(t);
                  refresh();
                }}
              >
                {t}
              </button>
            ))}
            {restoreId && (
              <button
                onClick={() => {
                  const recent = projects.find((p) => p.id === restoreId);
                  if (recent) open(recent);
                }}
              >
                Resume latest project →
              </button>
            )}
            <button onClick={() => importFile.current?.click()}>
              Import editable JSON
            </button>
          </div>
          {tab === "Templates" ? (
            <>
              <div className="studio-categories">
                {[
                  "All",
                  ...new Set(templateList(kind).map((t) => t.category)),
                ].map((c) => (
                  <button
                    key={c}
                    className={category === c ? "active" : ""}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="studio-gallery">
                {templates.map((t) => {
                  const sample =
                    kind === "promotion"
                      ? promotionTemplate(t.id)
                      : calendarTemplate(t.id);
                  return (
                    <button
                      className="studio-template"
                      key={t.id}
                      onClick={() => open(sample)}
                    >
                      <div className={`studio-thumb ${kind}`}>
                        <DesignArtwork doc={sample} />
                      </div>
                      <div>
                        <span>{t.category}</span>
                        <h3>{t.name}</h3>
                        <p>
                          {kind === "promotion"
                            ? "Editable layers · local product cutouts"
                            : "Accurate dates · print ready"}
                        </p>
                      </div>
                      <b>Make it yours →</b>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="studio-gallery">
              {projects
                .filter(
                  (p) =>
                    p.kind === kind &&
                    p.name.toLowerCase().includes(search.toLowerCase()),
                )
                .slice(0, tab === "Recent projects" ? 8 : 100)
                .map((p) => (
                  <article className="studio-template" key={p.id}>
                    <button
                      className="studio-saved-preview"
                      onClick={() => open(p)}
                    >
                      <div className={`studio-thumb ${kind}`}>
                        <DesignArtwork doc={p} />
                      </div>
                      <h3>{p.name}</h3>
                      <p>
                        {new Date(p.savedAt).toLocaleString()} ·{" "}
                        {p.pages.length} page(s)
                      </p>
                    </button>
                    <button
                      onClick={() => {
                        if (
                          window.confirm(`Delete “${p.name}” from this device?`)
                        )
                          void deleteProject(p.id)
                            .then(refresh)
                            .catch((e) => setIssue(String(e)));
                      }}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </article>
                ))}
              {!projects.some((p) => p.kind === kind) && (
                <p>
                  Your saved projects will appear here. Start with a template.
                </p>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="studio-toolbar">
            <button
              title="Ctrl+A · unlocked visible layers"
              onClick={() =>
                setMulti(
                  nodes.filter((n) => !n.locked && !n.hidden).map((n) => n.id),
                )
              }
            >
              Select all layers
            </button>
            <button
              disabled={!multi.length && !selected}
              title="Ctrl+D"
              onClick={duplicateSelection}
            >
              Duplicate selection
            </button>
            <button
              disabled={!multi.length && !selected}
              title="Delete · locked layers stay fixed"
              onClick={deleteSelection}
            >
              Delete selection
            </button>
            <input
              className="project-name"
              style={{ width: 190, flex: "1 1 190px", maxWidth: 320 }}
              aria-label="Design name"
              value={doc.name}
              maxLength={100}
              onChange={(e) => set({ name: e.target.value })}
            />
            <button
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              disabled={!history.current.length || !!busy}
              onClick={undo}
            >
              <Undo2 size={16} />
            </button>
            <button
              aria-label="Redo"
              title="Redo"
              disabled={!future.current.length || !!busy}
              onClick={redo}
            >
              <Redo2 size={16} />
            </button>
            <button
              onClick={() =>
                void saveProject(doc)
                  .then(() => {
                    setSavedStatus("Saved locally");
                    refresh();
                  })
                  .catch((e) => setIssue(String(e)))
              }
            >
              <Save size={15} /> Save template
            </button>
            <span className="save-status" role="status">
              {savedStatus}
            </span>
            <button
              onClick={() =>
                downloadFile(
                  new Blob([JSON.stringify(doc, null, 2)], {
                    type: "application/json",
                  }),
                  `${doc.name}.json`,
                )
              }
            >
              JSON backup
            </button>
            <label>
              Zoom
              <select
                aria-label="Canvas zoom"
                value={zoom}
                onChange={(e) => setZoom(+e.target.value)}
              >
                {[50, 75, 100, 125, 150, 200].map((v) => (
                  <option key={v} value={v}>
                    {v}%
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="studio-workspace">
            <aside className="studio-elements">
              <h3>
                <Plus size={16} /> Elements
              </h3>
              <div className="element-buttons">
                <button onClick={() => addNode("text")}>Text / සිංහල</button>
                <button
                  onClick={() => upload.current?.click()}
                  disabled={!!busy}
                >
                  <ImagePlus size={15} />{" "}
                  {kind === "promotion" ? "Product / logo" : "Photo / logo"}
                </button>
                <button onClick={() => addNode("rect")}>Rectangle</button>
                <button onClick={() => addNode("ellipse")}>
                  Circle / podium
                </button>
                <button onClick={() => addNode("badge")}>Offer badge</button>
                {kind === "calendar" && (
                  <button onClick={() => addNode("month")}>Month block</button>
                )}
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={grid}
                  onChange={(e) => setGrid(e.target.checked)}
                />{" "}
                Grid & snap
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={guides}
                  onChange={(e) => setGuides(e.target.checked)}
                />{" "}
                Alignment & safe guides
              </label>
              {kind === "promotion" && (
                <label>
                  <input
                    type="checkbox"
                    checked={autoRemove}
                    onChange={(e) => setAutoRemove(e.target.checked)}
                  />{" "}
                  Remove product background on upload
                </label>
              )}
              <h3>
                <Layers size={16} /> Layers
              </h3>
              <small>Top of list = front. Check layers to group.</small>
              <div className="studio-layers">
                {[...nodes].reverse().map((n) => (
                  <div
                    key={n.id}
                    className={selected === n.id ? "selected" : ""}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Group ${n.name}`}
                      checked={multi.includes(n.id)}
                      onChange={(e) =>
                        setMulti((v) =>
                          e.target.checked
                            ? [...v, n.id]
                            : v.filter((id) => id !== n.id),
                        )
                      }
                    />
                    <button onClick={() => setSelected(n.id)}>
                      {n.locked && <LockKeyhole size={11} />} {n.name}
                      {n.hidden ? " (hidden)" : ""}
                    </button>
                  </div>
                ))}
              </div>
              <button
                disabled={multi.length < 2}
                onClick={() => {
                  const group = uid();
                  change((d) => ({
                    ...d,
                    pages: d.pages.map((p, i) =>
                      i === page
                        ? {
                            ...p,
                            nodes: p.nodes.map((n) =>
                              multi.includes(n.id) ? { ...n, group } : n,
                            ),
                          }
                        : p,
                    ),
                  }));
                  setMulti([]);
                }}
              >
                Group checked
              </button>
              <button
                disabled={!current?.group}
                onClick={() => {
                  const group = current?.group;
                  change((d) => ({
                    ...d,
                    pages: d.pages.map((p, i) =>
                      i === page
                        ? {
                            ...p,
                            nodes: p.nodes.map((n) =>
                              n.group === group
                                ? { ...n, group: undefined }
                                : n,
                            ),
                          }
                        : p,
                    ),
                  }));
                }}
              >
                Ungroup selected
              </button>
              <details>
                <summary>Templates</summary>
                {templateList(kind).map((t) => (
                  <button
                    key={t.id}
                    onClick={() =>
                      open(
                        kind === "promotion"
                          ? promotionTemplate(t.id)
                          : calendarTemplate(t.id),
                      )
                    }
                  >
                    {t.name}
                  </button>
                ))}
              </details>
            </aside>
            <section className="studio-stage">
              <div className="studio-stage-label">
                <span>● LIVE PREVIEW</span>
                <small>
                  {Math.round(doc.width)} × {Math.round(doc.height)} px ·{" "}
                  {((doc.width / 96) * 25.4).toFixed(1)} ×{" "}
                  {((doc.height / 96) * 25.4).toFixed(1)} mm
                </small>
              </div>
              <div className="studio-page-tabs">
                {doc.pages.map((p, i) => (
                  <button
                    key={p.id}
                    className={page === i ? "active" : ""}
                    onClick={() => {
                      setPage(i);
                      setSelected(null);
                      setMulti([]);
                    }}
                  >
                    {p.name}
                  </button>
                ))}
                <button
                  title="Duplicate page"
                  disabled={doc.pages.length >= 24}
                  onClick={() => {
                    set({
                      pages: [
                        ...doc.pages,
                        {
                          ...pageData,
                          id: uid(),
                          name: `Page ${doc.pages.length + 1}`,
                          nodes: pageData.nodes.map((n) => ({
                            ...n,
                            id: uid(),
                            group: undefined,
                          })),
                        },
                      ],
                    });
                    setPage(doc.pages.length);
                  }}
                >
                  + Page
                </button>
                {doc.pages.length > 1 && (
                  <button
                    onClick={() => {
                      set({ pages: doc.pages.filter((_, i) => i !== page) });
                      setPage(0);
                      setSelected(null);
                    }}
                  >
                    Delete page
                  </button>
                )}
              </div>
              <div className="studio-canvas-scroll">
                <div
                  className="studio-paper"
                  style={{
                    width: `${zoom}%`,
                    minWidth: zoom > 100 ? `${zoom}%` : undefined,
                    aspectRatio: `${doc.width}/${doc.height}`,
                  }}
                >
                  <DesignViewport
                    template={previewTemplate}
                    fields={previewFields}
                    artwork={artwork}
                    width={doc.width}
                    height={doc.height}
                    selected={selected}
                    onSelect={select}
                    onEdit={viewportEdit}
                    onGestureEnd={() => {
                      resizeBase.current = null;
                      checkpoint.current = 0;
                    }}
                    onInspect={noop}
                    onAvailable={noop}
                    scalableElements={nodes
                      .filter((n) => !n.locked)
                      .map((n) => n.id)}
                    designElements={ids}
                    labels={labels}
                    disabled={!!busy}
                    ready={true}
                  />
                </div>
              </div>
              <p className="studio-canvas-hint">
                Select a layer · Drag to move · Corner handles resize · Arrow
                keys nudge · Shift + arrows move 10 px
              </p>
            </section>
            <aside className="studio-properties">
              <h3>{current ? current.name : "Canvas & export"}</h3>
              {kind === "promotion" && (
                <PromotionLooks doc={doc} page={page} onChange={change} />
              )}
              {kind === "promotion" && (
                <PromotionTools
                  doc={doc}
                  page={page}
                  ids={multi.length ? multi : selected ? [selected] : []}
                  onChange={change}
                  notify={notify}
                />
              )}
              {current && (
                <section>
                  <label>
                    Layer name
                    <input
                      value={current.name}
                      maxLength={80}
                      onChange={(e) =>
                        patch(current.id, { name: e.target.value })
                      }
                    />
                  </label>
                  <div className="property-row">
                    <label>
                      <input
                        type="checkbox"
                        checked={current.locked}
                        onChange={(e) =>
                          patch(current.id, { locked: e.target.checked })
                        }
                      />{" "}
                      Locked
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={!current.hidden}
                        onChange={(e) =>
                          patch(current.id, { hidden: !e.target.checked })
                        }
                      />{" "}
                      Visible
                    </label>
                  </div>
                  <fieldset disabled={current.locked}>
                    <AdvancedNodeControls
                      node={current}
                      onPatch={(p) => patch(current.id, p)}
                    />
                    {current.type === "text" && (
                      <label>
                        Text
                        <textarea
                          aria-label="Element text"
                          rows={3}
                          value={current.text || ""}
                          onChange={(e) =>
                            patch(current.id, { text: e.target.value }, true)
                          }
                        />
                      </label>
                    )}
                    {(current.type === "text" || current.type === "month") && (
                      <>
                        <label>
                          Font
                          <select
                            value={current.font}
                            onChange={(e) =>
                              patch(current.id, { font: e.target.value })
                            }
                          >
                            {fonts.map((f) => (
                              <option key={f}>{f}</option>
                            ))}
                          </select>
                        </label>
                        {numeric(
                          "Font size",
                          current.fontSize,
                          (v) => patch(current.id, { fontSize: v }),
                          1,
                          2000,
                        )}
                        <label>
                          <input
                            type="checkbox"
                            checked={current.bold}
                            onChange={(e) =>
                              patch(current.id, { bold: e.target.checked })
                            }
                          />{" "}
                          Bold
                        </label>
                      </>
                    )}
                    {current.type === "month" && (
                      <>
                        <label>
                          Month
                          <select
                            value={current.month || 0}
                            onChange={(e) =>
                              patch(current.id, { month: +e.target.value })
                            }
                          >
                            {Array.from({ length: 12 }, (_, i) => (
                              <option value={i} key={i}>
                                {i + 1}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Custom month heading
                          <input
                            value={current.text || ""}
                            placeholder="Automatic translated heading"
                            onChange={(e) =>
                              patch(current.id, { text: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          Date color
                          <input
                            type="color"
                            aria-label="Calendar date color"
                            value={current.dateColor || "#293b49"}
                            onChange={(e) =>
                              patch(current.id, { dateColor: e.target.value })
                            }
                          />
                        </label>
                        {numeric(
                          "Date font size",
                          current.dateSize || 16,
                          (v) => patch(current.id, { dateSize: v }),
                          4,
                          160,
                        )}
                        {numeric(
                          "Cell spacing",
                          current.gap || 0,
                          (v) => patch(current.id, { gap: v }),
                          0,
                          20,
                        )}
                      </>
                    )}
                    <div className="property-row">
                      {numeric("X", current.x, (v) =>
                        patch(current.id, { x: v }),
                      )}
                      {numeric("Y", current.y, (v) =>
                        patch(current.id, { y: v }),
                      )}
                    </div>
                    <div className="property-row">
                      {numeric(
                        "Width",
                        current.width,
                        (v) => patch(current.id, { width: v }),
                        1,
                        16000,
                      )}
                      {numeric(
                        "Height",
                        current.height,
                        (v) => patch(current.id, { height: v }),
                        1,
                        16000,
                      )}
                    </div>
                    {numeric(
                      "Rotation",
                      current.rotation,
                      (v) => patch(current.id, { rotation: v }),
                      -180,
                      180,
                    )}
                    <div className="property-row">
                      <label>
                        Color
                        <input
                          type="color"
                          aria-label="Element color"
                          value={current.fill}
                          onChange={(e) =>
                            patch(current.id, { fill: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Border
                        <input
                          type="color"
                          value={current.stroke}
                          onChange={(e) =>
                            patch(current.id, { stroke: e.target.value })
                          }
                        />
                      </label>
                    </div>
                    {numeric(
                      "Border width",
                      current.strokeWidth,
                      (v) => patch(current.id, { strokeWidth: v }),
                      0,
                      50,
                    )}
                    {numeric(
                      "Corner radius",
                      current.radius,
                      (v) => patch(current.id, { radius: v }),
                      0,
                      1000,
                    )}
                    <label>
                      Gradient
                      <input
                        type="color"
                        value={current.gradient || current.fill}
                        onChange={(e) =>
                          patch(current.id, { gradient: e.target.value })
                        }
                      />
                    </label>
                    <button
                      onClick={() => patch(current.id, { gradient: undefined })}
                    >
                      Solid fill
                    </button>
                    <label>
                      Opacity
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step=".01"
                        value={current.opacity}
                        onChange={(e) =>
                          patch(current.id, { opacity: +e.target.value }, true)
                        }
                      />
                    </label>
                    <div className="property-row">
                      <label>
                        <input
                          type="checkbox"
                          checked={current.shadow}
                          onChange={(e) =>
                            patch(current.id, { shadow: e.target.checked })
                          }
                        />{" "}
                        Shadow
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={current.glow}
                          onChange={(e) =>
                            patch(current.id, { glow: e.target.checked })
                          }
                        />{" "}
                        Glow
                      </label>
                    </div>
                    {current.type === "image" && (
                      <>
                        <button onClick={() => upload.current?.click()}>
                          <ImagePlus size={14} /> Replace image
                        </button>
                        {current.src && current.original && (
                          <button onClick={() => setCorrecting(current.id)}>
                            <WandSparkles size={14} /> Refine / original preview
                          </button>
                        )}
                        {current.src && (
                          <button
                            onClick={() =>
                              downloadFile(
                                dataUrlBlob(current.src!),
                                "image-transparent.png",
                              )
                            }
                          >
                            Download PNG
                          </button>
                        )}
                      </>
                    )}
                    <div className="property-row">
                      <button
                        onClick={() =>
                          patch(current.id, {
                            x: (doc.width - current.width) / 2,
                          })
                        }
                      >
                        Center X
                      </button>
                      <button
                        onClick={() =>
                          patch(current.id, {
                            y: (doc.height - current.height) / 2,
                          })
                        }
                      >
                        Center Y
                      </button>
                    </div>
                    <div className="property-row">
                      <button onClick={() => reorder(current.id, 1)}>
                        Forward
                      </button>
                      <button onClick={() => reorder(current.id, -1)}>
                        Backward
                      </button>
                    </div>
                    <div className="property-row">
                      <button onClick={duplicate}>Duplicate</button>
                      <button onClick={remove}>
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </fieldset>
                  <button onClick={() => setSelected(null)}>
                    Canvas settings ↓
                  </button>
                </section>
              )}
              <details open={!current}>
                <summary>Canvas size & background</summary>
                <label>
                  Preset
                  <select
                    aria-label="Canvas size preset"
                    value=""
                    onChange={(e) => {
                      const preset = presets.find(
                        (p) => p[0] === e.target.value,
                      );
                      if (preset)
                        try {
                          change(
                            resizeDocument(
                              doc,
                              preset[1],
                              preset[2],
                              scaleResize,
                            ),
                          );
                        } catch (err) {
                          setIssue(String(err));
                        }
                    }}
                  >
                    <option value="">Choose dimensions…</option>
                    {presets.map((p) => (
                      <option key={p[0]}>{p[0]}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Units
                  <select
                    value={unit}
                    onChange={(e) => {
                      const next = e.target.value as Unit;
                      setUnit(next);
                      setCustomW(
                        String(+(doc.width / toPixels(1, next)).toFixed(2)),
                      );
                      setCustomH(
                        String(+(doc.height / toPixels(1, next)).toFixed(2)),
                      );
                    }}
                  >
                    {["px", "mm", "cm", "in"].map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </label>
                <div className="property-row">
                  <label>
                    Custom width
                    <input
                      type="number"
                      value={customW}
                      onChange={(e) => setCustomW(e.target.value)}
                    />
                  </label>
                  <label>
                    Custom height
                    <input
                      type="number"
                      value={customH}
                      onChange={(e) => setCustomH(e.target.value)}
                    />
                  </label>
                </div>
                <label>
                  <input
                    type="checkbox"
                    checked={scaleResize}
                    onChange={(e) => setScaleResize(e.target.checked)}
                  />{" "}
                  Scale existing elements proportionally
                </label>
                <button
                  onClick={() => {
                    try {
                      change(
                        resizeDocument(
                          doc,
                          toPixels(+customW, unit),
                          toPixels(+customH, unit),
                          scaleResize,
                        ),
                      );
                    } catch (err) {
                      setIssue(String(err));
                    }
                  }}
                >
                  Apply size
                </button>
                <small>
                  Physical dimensions use 96 design px/in. Output resolution
                  uses the export DPI below.
                </small>
                <div className="property-row">
                  <label>
                    Background
                    <input
                      type="color"
                      value={doc.background}
                      onChange={(e) => set({ background: e.target.value })}
                    />
                  </label>
                  <label>
                    Gradient
                    <input
                      type="color"
                      value={doc.gradient || doc.background}
                      onChange={(e) => set({ gradient: e.target.value })}
                    />
                  </label>
                </div>
                <button onClick={() => set({ gradient: "" })}>
                  Solid background
                </button>
              </details>
              {kind === "promotion" ? (
                <details open={!current}>
                  <summary>
                    <Sparkles size={14} /> Offer facts & bilingual captions
                  </summary>
                  {Object.entries(doc.facts).map(([key, value]) => (
                    <label key={key}>
                      {
                        (
                          {
                            product: "Product name",
                            description: "Product description",
                            original: "Original price (LKR)",
                            sale: "Sale price (LKR)",
                            validity: "Offer validity",
                            business: "Business name",
                            contact: "Contact / social",
                            audience: "Target audience",
                            category: "Promotion category",
                          } as Record<string, string>
                        )[key]
                      }
                      <input
                        aria-label={`Offer ${key}`}
                        value={value}
                        maxLength={key === "description" ? 600 : 180}
                        onChange={(e) =>
                          set({
                            facts: { ...doc.facts, [key]: e.target.value },
                          })
                        }
                      />
                    </label>
                  ))}
                  <p className="discount-result">
                    {discount(doc.facts.original, doc.facts.sale) === null
                      ? "Enter valid prices to calculate the discount."
                      : `${discount(doc.facts.original, doc.facts.sale)}% discount`}
                  </p>
                  <button
                    onClick={() => {
                      const facts = doc.facts;
                      change((d) => ({
                        ...d,
                        pages: d.pages.map((p) => ({
                          ...p,
                          nodes: p.nodes.map((n) =>
                            n.name === "Business name"
                              ? { ...n, text: facts.business || n.text }
                              : n.name === "Contact details"
                                ? { ...n, text: facts.contact || n.text }
                                : n.name === "Badge label" &&
                                    discount(facts.original, facts.sale) !==
                                      null
                                  ? {
                                      ...n,
                                      text: `${discount(facts.original, facts.sale)}%\nOFF`,
                                    }
                                  : n,
                          ),
                        })),
                      }));
                      if (facts.product) {
                        const n = node(
                          "text",
                          "Product & price",
                          doc.width * 0.32,
                          doc.height * 0.86,
                          doc.width * 0.6,
                          80,
                          {
                            text: `${facts.product}${facts.sale ? ` · LKR ${facts.sale}` : ""}${facts.original ? `\nOriginally LKR ${facts.original}` : ""}`,
                            fontSize: 28,
                          },
                        );
                        change((d) => ({
                          ...d,
                          pages: d.pages.map((p, i) =>
                            i === page
                              ? {
                                  ...p,
                                  nodes: p.nodes.some(
                                    (item) => item.name === "Product & price",
                                  )
                                    ? p.nodes.map((item) =>
                                        item.name === "Product & price"
                                          ? { ...item, text: n.text }
                                          : item,
                                      )
                                    : [...p.nodes, n],
                                }
                              : p,
                          ),
                        }));
                      }
                    }}
                  >
                    Apply facts to poster
                  </button>
                  <label>
                    Tone
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                    >
                      {tones.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Local Ollama model
                    <input
                      value={ollamaModel}
                      onChange={(e) => setOllamaModel(e.target.value)}
                      placeholder="qwen2.5:3b"
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={emoji}
                      onChange={(e) => setEmoji(e.target.checked)}
                    />{" "}
                    Include emojis
                  </label>
                  <button disabled={!!busy} onClick={() => void captions()}>
                    Generate single custom-tone caption
                  </button>
                  <small>
                    {captionSource ||
                      "Uses your local Ollama model when available, otherwise fact-based offline captions."}
                  </small>
                  <CaptionChoices
                    facts={doc.facts}
                    emoji={emoji}
                    model={ollamaModel}
                    onSelect={(text) => set({ captions: text })}
                  />
                  <label>
                    Editable captions
                    <textarea
                      aria-label="Editable captions"
                      rows={12}
                      value={doc.captions}
                      onChange={(e) => set({ captions: e.target.value })}
                    />
                  </label>
                  <div className="property-row">
                    <button
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(doc.captions)
                          .then(() => notify("Captions copied."))
                          .catch(() =>
                            setIssue(
                              "Clipboard unavailable. Select and copy the caption text.",
                            ),
                          )
                      }
                    >
                      Copy
                    </button>
                    <button
                      onClick={() =>
                        downloadFile(
                          new Blob([doc.captions], {
                            type: "text/plain;charset=utf-8",
                          }),
                          "captions.txt",
                        )
                      }
                    >
                      Save .txt
                    </button>
                  </div>
                </details>
              ) : (
                <details open={!current}>
                  <summary>
                    <CalendarDays size={14} /> Calendar & verified events
                  </summary>
                  {numeric(
                    "Calendar year",
                    doc.year,
                    (v) => {
                      if (Number.isInteger(v))
                        set({
                          year: v,
                          pages: doc.pages.map((p) => ({
                            ...p,
                            nodes: p.nodes.map((n) =>
                              n.name === "Year" ? { ...n, text: String(v) } : n,
                            ),
                          })),
                        });
                    },
                    1600,
                    9999,
                    1,
                  )}
                  <label>
                    Language
                    <select
                      value={doc.language}
                      onChange={(e) =>
                        set({
                          language: e.target
                            .value as DesignDocument["language"],
                        })
                      }
                    >
                      <option value="en">English</option>
                      <option value="si">සිංහල</option>
                      <option value="ta">தமிழ்</option>
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={doc.monday}
                      onChange={(e) => set({ monday: e.target.checked })}
                    />{" "}
                    Monday first
                  </label>
                  <div className="property-row">
                    <label>
                      Weekends
                      <input
                        type="color"
                        value={doc.weekend}
                        onChange={(e) => set({ weekend: e.target.value })}
                      />
                    </label>
                    <label>
                      Holidays
                      <input
                        type="color"
                        value={doc.holidayColor}
                        onChange={(e) => set({ holidayColor: e.target.value })}
                      />
                    </label>
                  </div>
                  <p>
                    {doc.holidays.length} imported events. Public/Poya dates
                    appear only from your verified imports.
                  </p>
                  <button onClick={() => holidayFile.current?.click()}>
                    Import holiday / event CSV or JSON
                  </button>
                  <button
                    onClick={() =>
                      downloadFile(
                        new Blob(["date,name,type\r\n"], { type: "text/csv" }),
                        "holiday-import-template.csv",
                      )
                    }
                  >
                    CSV header template
                  </button>
                  <small>
                    date,name,type · YYYY-MM-DD · public / poya / event /
                    birthday / reminder. Import dates from an official Sri
                    Lankan holiday list.
                  </small>
                  <label>
                    Manual event date
                    <input type="date" id={`${kind}-event-date`} />
                  </label>
                  <label>
                    Event name
                    <input id={`${kind}-event-name`} maxLength={160} />
                  </label>
                  <label>
                    Event type
                    <select id={`${kind}-event-type`}>
                      {["event", "public", "poya", "birthday", "reminder"].map(
                        (t) => (
                          <option key={t}>{t}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <button
                    onClick={() => {
                      try {
                        const date = (
                            document.getElementById(
                              `${kind}-event-date`,
                            ) as HTMLInputElement
                          ).value,
                          name = (
                            document.getElementById(
                              `${kind}-event-name`,
                            ) as HTMLInputElement
                          ).value,
                          type = (
                            document.getElementById(
                              `${kind}-event-type`,
                            ) as HTMLSelectElement
                          ).value;
                        const rows = parseHolidays(
                          JSON.stringify([{ date, name, type }]),
                        );
                        set({ holidays: [...doc.holidays, ...rows] });
                      } catch (error) {
                        setIssue(String(error));
                      }
                    }}
                  >
                    Add verified event
                  </button>
                  {doc.holidays.map((h, i) => (
                    <div key={`${h.date}-${i}`} className="event-row">
                      <span>
                        {h.date} · {h.name} ({h.type})
                      </span>
                      <button
                        aria-label={`Remove ${h.name}`}
                        onClick={() =>
                          set({
                            holidays: doc.holidays.filter((_, at) => at !== i),
                          })
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </details>
              )}
              <details open={!current}>
                <summary>
                  <Download size={14} /> Export & print
                </summary>
                {numeric(
                  "Export DPI",
                  doc.dpi,
                  (v) => set({ dpi: v }),
                  72,
                  600,
                  1,
                )}
                {numeric(
                  "Safe margin (mm)",
                  doc.margin,
                  (v) => set({ margin: v }),
                  0,
                  100,
                )}
                {numeric(
                  "Binding margin (mm)",
                  doc.binding,
                  (v) => set({ binding: v }),
                  0,
                  100,
                )}
                {numeric(
                  "Bleed (mm)",
                  doc.bleed,
                  (v) => set({ bleed: v }),
                  0,
                  20,
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={doc.cropMarks}
                    onChange={(e) => set({ cropMarks: e.target.checked })}
                  />{" "}
                  PDF crop marks
                </label>
                <label>
                  Format
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as typeof format)}
                  >
                    <option value="pdf">Print-ready PDF</option>
                    <option value="png">High-resolution PNG</option>
                    <option value="jpeg">High-resolution JPG</option>
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={allPages}
                    onChange={(e) => setAllPages(e.target.checked)}
                  />{" "}
                  All pages (PDF / print)
                </label>
                <small>
                  Image export uses the selected page. PDF trim size:{" "}
                  {((doc.width / 96) * 25.4).toFixed(2)} ×{" "}
                  {((doc.height / 96) * 25.4).toFixed(2)} mm. Bleed extends the
                  edge artwork; verify your safe area.
                </small>
                <button
                  className="primary"
                  disabled={!!busy}
                  onClick={() => void doExport()}
                >
                  <Download size={15} /> Export {format.toUpperCase()}
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={printApproval}
                    onChange={(e) => setPrintApproval(e.target.checked)}
                  />{" "}
                  Operator approval: I checked dates, artwork, bleed and page
                  range.
                </label>
                <button
                  disabled={!!busy || !printApproval}
                  onClick={() => void doExport(true)}
                >
                  Open print preview
                </button>
                <small>
                  Desktop preview opens a system print dialog only after your
                  approval. Choose Actual size / 100% and the intended printer.
                </small>
              </details>
            </aside>
          </div>
        </>
      )}
      <input
        ref={upload}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void uploadImage(file);
          e.currentTarget.value = "";
        }}
      />
      <input
        ref={importFile}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file)
            void file
              .text()
              .then((text) => {
                if (text.length > 60000000)
                  throw new Error("JSON backup is too large.");
                const value: unknown = JSON.parse(text);
                if (!validDocument(value) || value.kind !== kind)
                  throw new Error("Invalid project or wrong studio type.");
                open({ ...value, id: uid() });
              })
              .catch((error) => setIssue(String(error)));
          e.currentTarget.value = "";
        }}
      />
      <input
        ref={holidayFile}
        type="file"
        accept=".csv,.json,text/csv,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file)
            void file
              .text()
              .then((text) => {
                if (text.length > 500000)
                  throw new Error("Holiday list is too large.");
                set({ holidays: parseHolidays(text) });
                notify("Verified holiday/event list imported.");
              })
              .catch((error) => setIssue(String(error)));
          e.currentTarget.value = "";
        }}
      />
      {correctNode?.src && correctNode.original && (
        <BackgroundEditor
          original={correctNode.original}
          processed={correctNode.src}
          onApply={(src) => patch(correctNode.id, { src })}
          onClose={() => setCorrecting(null)}
        />
      )}
    </main>
  );
}
