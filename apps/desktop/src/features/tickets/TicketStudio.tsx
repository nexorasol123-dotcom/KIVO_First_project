import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Layers3, Redo2, Save, Ticket, Undo2 } from "lucide-react";
import { downloadPdf, jpegArtwork } from "../../print-artwork";
import { numberedPdf, pageSizes, pointsPerMillimeter, sheetCutLines, sheetSerialIndices } from "../../print-sheet";
import { useHistoryState } from "../design/useHistoryState";
import { hasSinhala } from "../certificates/sinhala";
import { paintSerialPrefix, paintTicket, paintTicketSerial, ticketNumberPositions } from "./artwork";
import { createTicketDraft, readTicketDraft, saveTicketDraft, ticketRun, ticketSearchText, ticketUsesSinhala, type TicketDraft } from "./model";
import { ticketCategories, ticketTemplates, type TicketLanguage, type TicketTemplate } from "./templates";
import "./tickets.css";

const categories = ["All categories", ...ticketCategories];
const languageOptions = [
  { value: "all", label: "All languages" },
  { value: "en", label: "English" },
  { value: "si", label: "සිංහල" },
] as const;
const panels = ["Content", "Design", "Print setup"] as const;

function loadTicketFonts() {
  return Promise.all([
    document.fonts.load('16px "Noto Sans Sinhala"'),
    document.fonts.load('16px "Abhaya Libre"'),
  ]);
}

function TicketCanvas({ draft, fontsReady, width = 600, height = 250, serial = `${draft.prefix}0001`, longest = serial.length }: {
  draft: TicketDraft; fontsReady: boolean; width?: number; height?: number; serial?: string; longest?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scale = 960 / Math.max(width, height);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!context || !canvas) return;
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    paintTicket(context, width, height, draft);
    if (serial) paintTicketSerial(context, serial, width, height, draft, longest);
  }, [draft, fontsReady, height, longest, serial, width]);
  return <canvas ref={ref} width={Math.round(width * scale)} height={Math.round(height * scale)} role="img" aria-label={`${draft.title || "Untitled ticket"} ticket${serial ? `, ${serial}` : ""}`} />;
}

function SheetCanvas({ draft, run, page, longest, fontsReady }: {
  draft: TicketDraft; run: ReturnType<typeof ticketRun>; page: number; longest: number; fontsReady: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { sheet, serials } = run;
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !sheet) return;
    context.setTransform(canvas.width / sheet.width, 0, 0, canvas.height / sheet.height, 0, 0);
    context.setLineDash([]);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, sheet.width, sheet.height);
    const items = sheetSerialIndices(page, serials.length, sheet.cells.length, draft.order);
    items.forEach((item, index) => {
      const cell = sheet.cells[index];
      context.save();
      context.translate(cell.x, cell.y);
      paintTicket(context, sheet.cellWidth, sheet.cellHeight, draft);
      paintTicketSerial(context, serials[item], sheet.cellWidth, sheet.cellHeight, draft, longest);
      context.restore();
    });
    if (draft.cutGuides) {
      context.strokeStyle = "#737373";
      context.lineWidth = 0.4;
      context.setLineDash([3, 3]);
      context.beginPath();
      for (const [x1, y1, x2, y2] of sheetCutLines(sheet, items.length)) {
        context.moveTo(x1, y1);
        context.lineTo(x2, y2);
      }
      context.stroke();
    }
  }, [draft, fontsReady, longest, page, serials, sheet]);
  if (!sheet || !serials.length) return <p className="ticket-preview-message">Set a valid grid and number range to preview the sheet.</p>;
  const scale = 960 / Math.max(sheet.width, sheet.height);
  return <canvas ref={ref} width={Math.round(sheet.width * scale)} height={Math.round(sheet.height * scale)} role="img" aria-label={`Print sheet ${page + 1}`} />;
}

function TemplateGrid({ templates, fontsReady, open }: {
  templates: TicketTemplate[]; fontsReady: boolean; open: (draft: TicketDraft) => void;
}) {
  const [page, setPage] = useState(0);
  const pageSize = 12;
  const pageCount = Math.ceil(templates.length / pageSize);
  if (!pageCount) return <p className="ticket-preview-message">No templates match your search.</p>;
  return <>
    <div className="ticket-grid">
      {templates.slice(page * pageSize, (page + 1) * pageSize).map((template) => (
        <button key={template.id} className="ticket-template" onClick={() => open(createTicketDraft(template))} aria-label={`Use ${template.name} template`}>
          <div className="ticket-template-art" style={{ background: `${template.accent}22` }}>
            <TicketCanvas draft={createTicketDraft(template)} fontsReady={fontsReady} />
          </div>
          <div className="ticket-template-caption">
            <span><strong lang={template.language}>{template.name}</strong><small>{template.category}</small></span>
            <ArrowRight size={18} />
          </div>
        </button>
      ))}
    </div>
    {pageCount > 1 && <div className="ticket-pagination ticket-page-controls" aria-label="Template pages">
      <button aria-label="Previous template page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></button>
      <span aria-live="polite">{page + 1} / {pageCount}</span>
      <button aria-label="Next template page" disabled={page === pageCount - 1} onClick={() => setPage(page + 1)}><ChevronRight size={16} /></button>
    </div>}
  </>;
}

export default function TicketStudio({ search, notify }: { search: string; notify: (message: string) => void }) {
  const [draft, changeDraft, history] = useHistoryState<TicketDraft | null>(() => null);
  const [saved, setSaved] = useState(readTicketDraft);
  const [editing, setEditing] = useState(false);
  const [category, setCategory] = useState(categories[0]);
  const [language, setLanguage] = useState<TicketLanguage | "all">("all");
  const [fontsReady, setFontsReady] = useState(false);
  const [panel, setPanel] = useState<(typeof panels)[number]>("Content");
  const [view, setView] = useState<"ticket" | "sheet">("ticket");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState("");
  const run = useMemo(() => draft && ticketRun(draft), [draft]);
  const longest = Math.max(1, ...(run?.serials.map((serial) => serial.length) ?? []));
  const sheetCount = run?.sheet ? Math.ceil(run.serials.length / run.sheet.cells.length) : 0;
  const currentPage = Math.max(0, Math.min(page, sheetCount - 1));
  const first = run?.serials[0] ?? "";

  useEffect(() => {
    let active = true;
    loadTicketFonts().then(() => {
      if (active) setFontsReady(true);
    }).catch(() => {
      // The live preview can still use fallback fonts.
    });
    return () => { active = false; };
  }, []);

  function open(next: TicketDraft) {
    changeDraft(next);
    history.clear();
    setPanel("Content");
    setView("ticket");
    setPage(0);
    setExportError("");
    setEditing(true);
    window.scrollTo(0, 0);
  }

  function update<K extends keyof TicketDraft>(name: K, value: TicketDraft[K]) {
    changeDraft((previous) => previous && { ...previous, [name]: value });
    setExportError("");
  }

  function save() {
    if (!draft) return;
    try {
      saveTicketDraft(draft);
      setSaved(draft);
      notify("Ticket draft saved on this device.");
    } catch {
      setExportError("The draft could not be saved. You can still download the PDF.");
    }
  }

  async function exportPdf() {
    if (!draft || !run?.sheet || run.error || busy) return;
    setBusy(true);
    setExportError("");
    try {
      if (ticketUsesSinhala(draft)) {
        await loadTicketFonts().catch(() => { throw new Error("Could not load the Sinhala fonts for the PDF."); });
      }
      const { sheet, serials } = run;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(sheet.cellWidth * 300 / 72);
      canvas.height = Math.round(sheet.cellHeight * 300 / 72);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not render the ticket artwork.");
      context.setTransform(canvas.width / sheet.cellWidth, 0, 0, canvas.height / sheet.cellHeight, 0, 0);
      paintTicket(context, sheet.cellWidth, sheet.cellHeight, draft);
      const { main, stub } = ticketNumberPositions(sheet.cellWidth, sheet.cellHeight, draft.stub, longest);
      const mainPlacement = paintSerialPrefix(context, main, draft);
      const stubPlacement = draft.stub ? paintSerialPrefix(context, stub, draft) : null;
      const pdfSerials = hasSinhala(draft.prefix) ? serials.map((serial) => serial.slice(draft.prefix.length)) : serials;
      const artwork = await jpegArtwork(canvas);
      const style = { font: "mono" as const, bold: true, color: draft.accent };
      const pdf = numberedPdf(sheet, mainPlacement, pdfSerials, {
        artwork, fillCell: true, style, order: draft.order, cutGuides: draft.cutGuides,
        stub: stubPlacement ? { placement: stubPlacement, style } : undefined,
      });
      downloadPdf(pdf, "printflow-tickets.pdf");
      notify(`Ticket PDF ready: ${serials.length} tickets on ${sheetCount} ${sheetCount === 1 ? "sheet" : "sheets"}.`);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Could not create the ticket PDF.");
    } finally {
      setBusy(false);
    }
  }

  if (!editing || !draft || !run) {
    const resumable = draft ?? saved;
    const needle = ticketSearchText(search.trim());
    const templates = ticketTemplates.filter((template) =>
      (category === categories[0] || category === template.category) &&
      (language === "all" || language === template.language) &&
      ticketSearchText(`${template.name} ${template.category} ${template.title}`).includes(needle));
    const featured = ticketTemplates[0];
    return (
      <main className="ticket-studio">
        <header className="ticket-gallery-heading">
          <div><h1>Ticket Studio<span>.</span></h1><p>Design event tickets, raffle entries and admission passes.</p></div>
          {resumable && <button className="ticket-secondary" onClick={() => open(resumable)}>Continue draft <ArrowRight size={16} /></button>}
        </header>
        <section className="ticket-hero" aria-label="Featured ticket template">
          <div>
            <span className="ticket-hero-icon"><Ticket size={22} /></span>
            <h2>After Dark</h2>
            <p>A concert ticket with a matching tear-off stub. Edit the event details and export numbered print sheets.</p>
            <button className="ticket-hero-button" onClick={() => open(createTicketDraft(featured))}>Use After Dark <ArrowRight size={16} /></button>
          </div>
          <div className="ticket-hero-art"><TicketCanvas draft={createTicketDraft(featured)} fontsReady={fontsReady} /></div>
        </section>
        <section aria-labelledby="ticket-template-heading" className="ticket-library">
          <div className="ticket-library-heading"><h2 id="ticket-template-heading">Template library</h2><span>{templates.length} {templates.length === 1 ? "template" : "templates"}</span></div>
          <div className="ticket-filters" aria-label="Template categories">
            {categories.map((name) => <button key={name} aria-pressed={category === name} onClick={() => setCategory(name)}>{name}</button>)}
          </div>
          <div className="ticket-filters ticket-language-filter" aria-label="Template languages">
            {languageOptions.map(({ value, label }) => <button key={value} lang={value === "si" ? "si" : undefined} aria-pressed={language === value} onClick={() => setLanguage(value)}>{label}</button>)}
          </div>
          <TemplateGrid key={JSON.stringify([category, language, needle])} templates={templates} fontsReady={fontsReady} open={open} />
        </section>
      </main>
    );
  }

  const template = ticketTemplates.find(({ id }) => id === draft.templateId);
  const draftSaved = saved === draft;
  const width = (run.validSize ? run.width : 136) * pointsPerMillimeter;
  const height = (run.validSize ? run.height : 60) * pointsPerMillimeter;
  const input = (name: keyof Pick<TicketDraft, "title" | "organizer" | "schedule" | "venue" | "admission" | "note" | "prefix">, label: string, max: number) => (
    <label>{label}<input lang={draft.language === "si" || hasSinhala(draft[name]) ? "si" : undefined} value={draft[name]} maxLength={max} onChange={(event) => update(name, event.target.value)} /></label>
  );
  const numberInput = (name: keyof Pick<TicketDraft, "width" | "height" | "columns" | "rows" | "margin" | "gap" | "count" | "start" | "increment" | "digits">, label: string, min: number, max: number, step = 1) => (
    <label>{label}<input type="number" value={draft[name]} min={min} max={max} step={step} onChange={(event) => update(name, event.target.value)} /></label>
  );

  return (
    <main className="ticket-studio ticket-editor">
      <button className="ticket-back" onClick={() => { setEditing(false); window.scrollTo(0, 0); }}><ArrowLeft size={16} /> Templates</button>
      <header className="ticket-gallery-heading">
        <div><h1 lang={hasSinhala(draft.title) ? "si" : undefined}>{draft.title || "Untitled ticket"}<span>.</span></h1><p><span lang={template?.language}>{template?.name}</span> template · {draftSaved ? "Saved on this device" : "Ticket draft"}</p></div>
        <div className="ticket-editor-actions">
          <button className="ticket-secondary ticket-icon" aria-label="Undo ticket edit" onClick={history.undo} disabled={!history.canUndo}><Undo2 size={17} /></button>
          <button className="ticket-secondary ticket-icon" aria-label="Redo ticket edit" onClick={history.redo} disabled={!history.canRedo}><Redo2 size={17} /></button>
          <button className="ticket-secondary" onClick={save}><Save size={16} /> Save draft</button>
          <button className="ticket-primary" onClick={() => void exportPdf()} disabled={!!run.error || busy}><ArrowDownToLine size={17} /> {busy ? "Preparing PDF…" : "Download PDF"}</button>
        </div>
      </header>
      {(run.error || exportError) && <div role="alert" className="ticket-error">{run.error || exportError}</div>}
      <div className="ticket-workspace">
        <section className="ticket-preview" aria-labelledby="ticket-preview-title">
          <div className="ticket-preview-toolbar">
            <h2 id="ticket-preview-title"><span /> Live preview</h2>
            <div className="ticket-segment" aria-label="Preview mode">
              <button aria-pressed={view === "ticket"} onClick={() => setView("ticket")}>Ticket</button>
              <button aria-pressed={view === "sheet"} onClick={() => setView("sheet")}>Print sheet</button>
            </div>
          </div>
          <div className={`ticket-preview-area ${view === "sheet" ? "is-sheet" : ""}`}>
            {view === "ticket" ? <TicketCanvas draft={draft} width={width} height={height} serial={first} longest={longest} fontsReady={fontsReady} /> : <SheetCanvas draft={draft} run={run} page={currentPage} longest={longest} fontsReady={fontsReady} />}
          </div>
          <div className="ticket-preview-footer">
            <span>{run.validSize ? `${run.width} × ${run.height} mm` : "Ticket size invalid"}{draft.stub ? " · Matching stub" : ""}</span>
            {view === "sheet" && sheetCount > 0 && (
              <div className="ticket-page-controls"><button aria-label="Previous sheet" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button><span>{currentPage + 1} / {sheetCount}</span><button aria-label="Next sheet" disabled={currentPage + 1 >= sheetCount} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button></div>
            )}
          </div>
        </section>
        <section className="ticket-controls" aria-label="Ticket settings">
          <div className="ticket-controls-heading"><Layers3 size={19} /><h2>Personalize ticket</h2></div>
          <div className="ticket-panel-tabs" aria-label="Editing panels">{panels.map((name) => <button key={name} aria-pressed={panel === name} onClick={() => setPanel(name)}>{name}</button>)}</div>
          <div className="ticket-form">
            {panel === "Content" && <>
              <label>Ticket language<select value={draft.language} onChange={(event) => update("language", event.target.value === "si" ? "si" : "en")}>
                <option value="en">English</option><option value="si" lang="si">සිංහල</option>
              </select></label>
              {ticketUsesSinhala(draft) && <p className="ticket-typing-help" lang="si">Helakuru හෝ Windows Sinhala Wijesekara යතුරුපුවරුවෙන් Unicode සිංහල ටයිප් කරන්න.</p>}
              {input("title", "Event title", 72)}{input("organizer", "Organizer", 72)}{input("schedule", "Date and time", 72)}
              {input("venue", "Venue", 72)}{input("admission", "Admission / ticket type", 40)}{input("note", "Footer note", 100)}
            </>}
            {panel === "Design" && <>
              {ticketUsesSinhala(draft) && <label>Sinhala font<select value={draft.font} onChange={(event) => update("font", event.target.value === "abhaya" ? "abhaya" : "sinhala")}>
                <option value="sinhala">Noto Sans Sinhala</option><option value="abhaya">Abhaya Libre</option>
              </select></label>}
              <div className="ticket-colors">{([ ["background", "Paper"], ["ink", "Text"], ["accent", "Accent / serial"] ] as const).map(([key, label]) => (
                <label key={key}>{label}<input type="color" value={draft[key]} onChange={(event) => update(key, event.target.value)} /></label>
              ))}</div>
              <div className="ticket-form-pair">{numberInput("width", "Ticket width (mm)", 35, 297, 0.1)}{numberInput("height", "Ticket height (mm)", 23, 297, 0.1)}</div>
              <label className="ticket-toggle"><input type="checkbox" checked={draft.stub} onChange={(event) => update("stub", event.target.checked)} /> Include matching tear-off stub</label>
            </>}
            {panel === "Print setup" && <>
              <div className="ticket-form-pair">
                <label>Paper size<select value={draft.paper} onChange={(event) => update("paper", event.target.value as TicketDraft["paper"])}>{Object.keys(pageSizes).map((size) => <option key={size}>{size}</option>)}</select></label>
                <label>Orientation<select value={draft.landscape ? "landscape" : "portrait"} onChange={(event) => update("landscape", event.target.value === "landscape")}><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label>
                {numberInput("columns", "Columns", 1, 10)}{numberInput("rows", "Rows", 1, 10)}
                {numberInput("margin", "Margin (mm)", 0, 148, 0.1)}{numberInput("gap", "Gap (mm)", 0, 148, 0.1)}
              </div>
              <label className="ticket-toggle"><input type="checkbox" checked={draft.cutGuides} onChange={(event) => update("cutGuides", event.target.checked)} /> Print cut guides</label>
              <h3>Number sequence</h3>
              <div className="ticket-form-pair">{numberInput("count", "Total tickets", 1, 1000)}{numberInput("start", "Start number", 0, Number.MAX_SAFE_INTEGER)}{numberInput("increment", "Increment", 1, Number.MAX_SAFE_INTEGER)}{numberInput("digits", "Minimum digits", 1, 16)}</div>
              {input("prefix", "Serial prefix", 18)}
              <label>Numbering order<select value={draft.order} onChange={(event) => update("order", event.target.value as TicketDraft["order"])}><option value="sheet">Sheet by sheet</option><option value="cut-stack">Cut &amp; stack</option></select></label>
            </>}
          </div>
          {sheetCount > 0 && <div className="ticket-print-summary"><CalendarDays size={16} /> {run.serials.length} tickets · {run.sheet?.cells.length} per sheet · {sheetCount} {sheetCount === 1 ? "sheet" : "sheets"}</div>}
        </section>
      </div>
    </main>
  );
}
