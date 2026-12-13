import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownToLine, ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { Button } from "./ui";
import { renderLabel, type LabelDesign } from "../label-design";
import { downloadPdf, jpegArtwork, readPrintArtwork } from "../print-artwork";
import { labelPdf, pageSizes, pointsPerMillimeter, sheetLayout } from "../print-sheet";
import "./print-studio.css";

const initialSize = {
  width: "60",
  height: "35",
  columns: "3",
  rows: "7",
  margin: "5",
  gap: "2",
  quantity: "21",
};

const initialDesign: Omit<LabelDesign, "artwork"> = {
  title: "",
  details: "",
  fontSize: 14,
  alignment: "center",
  position: "middle",
  textColor: "#172033",
  background: "#ffffff",
  artworkScale: 1,
};

const maxLabels = 1000;
const number = (value: string) => value.trim() ? Number(value) : NaN;
const points = (value: string) => number(value) * pointsPerMillimeter;

export default function LabelStudio() {
  const [size, setSize] = useState(initialSize);
  const [design, setDesign] = useState(initialDesign);
  const [paper, setPaper] = useState<keyof typeof pageSizes>("A4");
  const [landscape, setLandscape] = useState(false);
  const [artwork, setArtwork] = useState<Awaited<ReturnType<typeof readPrintArtwork>>>();
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [exportError, setExportError] = useState("");
  const [exported, setExported] = useState(false);
  const [page, setPage] = useState(0);
  const previewRef = useRef<HTMLCanvasElement>(null);

  const [shortSide, longSide] = pageSizes[paper];
  const [widthMm, heightMm] = landscape ? [longSide, shortSide] : [shortSide, longSide];
  const width = widthMm * pointsPerMillimeter;
  const height = heightMm * pointsPerMillimeter;
  const sheet = useMemo(() => sheetLayout({
    width,
    height,
    columns: number(size.columns),
    rows: number(size.rows),
    margin: points(size.margin),
    gap: points(size.gap),
    itemWidth: points(size.width),
    itemHeight: points(size.height),
  }), [height, size.columns, size.gap, size.height, size.margin, size.rows, size.width, width]);

  const quantity = number(size.quantity);
  const validQuantity = Number.isInteger(quantity) && quantity >= 1 && quantity <= maxLabels;
  const perSheet = sheet?.cells.length ?? 0;
  const totalSheets = validQuantity && perSheet ? Math.ceil(quantity / perSheet) : 0;
  const currentPage = Math.min(page, Math.max(0, totalSheets - 1));
  const onSheet = totalSheets ? Math.min(perSheet, quantity - currentPage * perSheet) : 0;
  const validFont = Number.isInteger(design.fontSize) && design.fontSize >= 6 && design.fontSize <= 72;
  const validScale = !artwork || (design.artworkScale >= 0.01 && design.artworkScale <= 1);
  const hasContent = !!(artwork || design.title.trim() || design.details.trim());
  const label = useMemo(() => sheet && validFont && validScale && hasContent
    ? renderLabel(sheet.cellWidth, sheet.cellHeight, { ...design, artwork: artwork?.canvas })
    : null, [artwork, design, hasContent, sheet, validFont, validScale]);

  useEffect(() => {
    const preview = previewRef.current;
    const context = preview?.getContext("2d");
    if (!preview || !context) return;
    context.setTransform(preview.width / width, 0, 0, preview.height / height, 0, 0);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    if (!sheet) return;

    context.strokeStyle = "#8e97ad";
    context.lineWidth = 0.65;
    context.setLineDash([3, 3]);
    sheet.cells.forEach((cell, index) => {
      if (label && index < onSheet) {
        context.drawImage(label.canvas, cell.x, cell.y, sheet.cellWidth, sheet.cellHeight);
      }
      context.strokeRect(cell.x, cell.y, sheet.cellWidth, sheet.cellHeight);
    });
  }, [height, label, onSheet, sheet, width]);

  const error = !sheet ? "The grid does not fit. Adjust the label dimensions, rows, columns, margin or gap."
    : !validQuantity ? `Enter a quantity from 1 to ${maxLabels}.`
    : !validFont ? "Enter a font size from 6 to 72 pt."
    : !validScale ? "Enter an artwork scale from 1 to 100%."
    : !hasContent ? "Add artwork or text to create a label."
    : !label ? "The label preview could not be prepared."
    : label.textOverflows ? "The text does not fit. Reduce the font size or edit the text."
    : "";

  function clearExportStatus() {
    setExported(false);
    setExportError("");
  }

  function updateSize(name: keyof typeof initialSize, value: string) {
    setSize((previous) => ({ ...previous, [name]: value }));
    clearExportStatus();
  }

  function updateDesign<K extends keyof typeof initialDesign>(name: K, value: (typeof initialDesign)[K]) {
    setDesign((previous) => ({ ...previous, [name]: value }));
    clearExportStatus();
  }

  async function upload(file?: File) {
    if (!file) return;
    setLoading(true);
    setUploadError("");
    clearExportStatus();
    try {
      setArtwork(await readPrintArtwork(file, { preserveTransparency: true }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not open the artwork.");
    } finally {
      setLoading(false);
    }
  }

  async function exportLabels() {
    if (!sheet || !label || error || loading || exporting) return;
    setExporting(true);
    clearExportStatus();
    try {
      const artwork = await jpegArtwork(label.canvas);
      downloadPdf(labelPdf(sheet, quantity, artwork), "printflow-labels.pdf");
      setExported(true);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Could not create the PDF.");
    } finally {
      setExporting(false);
    }
  }

  function sizeField(name: keyof typeof initialSize, title: string, min: number, max: number, step = 1) {
    return (
      <label>
        {title}
        <input type="number" min={min} max={max} step={step} value={size[name]} onChange={(event) => updateSize(name, event.target.value)} />
      </label>
    );
  }

  return (
    <div className="print-studio">
      <div className="page-heading">
        <div>
          <h1>Label Studio<span className="heading-dot">.</span></h1>
          <p>Design a label and print copies on a sheet.</p>
        </div>
        <Button className="print-studio-download" disabled={!!error || loading || exporting} onClick={() => void exportLabels()}>
          <ArrowDownToLine size={16} /> {exporting ? "Preparing PDF…" : "Download PDF"}
        </Button>
      </div>
      <div className="print-studio-layout">
        <div className="print-studio-settings">
          <section className="card print-studio-card" aria-labelledby="label-design">
            <h2 id="label-design">Label design</h2>
            <label className="print-studio-upload">
              <ImagePlus size={16} /> {loading ? "Loading artwork…" : artwork ? "Replace artwork" : "Choose PNG or JPEG"}
              <input type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" disabled={loading || exporting} onChange={(event) => {
                void upload(event.target.files?.[0]);
                event.target.value = "";
              }} />
            </label>
            {artwork && (
              <div className="print-studio-file">
                <span>{artwork.name}</span>
                <button type="button" className="icon-button" aria-label="Remove artwork" disabled={loading || exporting} onClick={() => {
                  setArtwork(undefined);
                  setUploadError("");
                  clearExportStatus();
                }}><X size={16} /></button>
              </div>
            )}
            {uploadError && <p className="print-studio-error" role="alert">{uploadError}</p>}
            <div className="print-studio-fields">
              <label className="print-studio-field-wide">
                Label title
                <input value={design.title} maxLength={100} onChange={(event) => updateDesign("title", event.target.value)} />
              </label>
              <label className="print-studio-field-wide">
                Details
                <textarea rows={3} value={design.details} maxLength={200} onChange={(event) => updateDesign("details", event.target.value)} />
              </label>
              <label>
                Font size (pt)
                <input type="number" min={6} max={72} value={Number.isNaN(design.fontSize) ? "" : design.fontSize} onChange={(event) => updateDesign("fontSize", event.target.valueAsNumber)} />
              </label>
              {artwork && (
                <label>
                  Artwork scale (%)
                  <input type="number" min={1} max={100} step={1} value={Number.isNaN(design.artworkScale) ? "" : Math.round(design.artworkScale * 100)} onChange={(event) => updateDesign("artworkScale", event.target.valueAsNumber / 100)} />
                </label>
              )}
              <label>
                Text alignment
                <select value={design.alignment} onChange={(event) => updateDesign("alignment", event.target.value as LabelDesign["alignment"])}>
                  <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                </select>
              </label>
              <label>
                Text position
                <select value={design.position} onChange={(event) => updateDesign("position", event.target.value as LabelDesign["position"])}>
                  <option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option>
                </select>
              </label>
              <label>Text color<input type="color" value={design.textColor} onChange={(event) => updateDesign("textColor", event.target.value)} /></label>
              <label>Background color<input type="color" value={design.background} onChange={(event) => updateDesign("background", event.target.value)} /></label>
            </div>
          </section>
          <section className="card print-studio-card" aria-labelledby="label-paper">
            <h2 id="label-paper">Paper layout</h2>
            <div className="print-studio-fields">
              <label>
                Paper size
                <select value={paper} onChange={(event) => { setPaper(event.target.value as keyof typeof pageSizes); clearExportStatus(); }}>
                  {Object.keys(pageSizes).map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
              <label>
                Orientation
                <select value={landscape ? "landscape" : "portrait"} onChange={(event) => { setLandscape(event.target.value === "landscape"); clearExportStatus(); }}>
                  <option value="portrait">Portrait</option><option value="landscape">Landscape</option>
                </select>
              </label>
              {sizeField("width", "Label width (mm)", 0.1, widthMm, 0.1)}
              {sizeField("height", "Label height (mm)", 0.1, heightMm, 0.1)}
              {sizeField("columns", "Columns", 1, 10)}
              {sizeField("rows", "Rows", 1, 10)}
              {sizeField("margin", "Sheet margin (mm)", 0, Math.min(widthMm, heightMm) / 2, 0.1)}
              {sizeField("gap", "Gap (mm)", 0, Math.max(widthMm, heightMm), 0.1)}
              {sizeField("quantity", "Total labels", 1, maxLabels)}
            </div>
          </section>
        </div>
        <section className="card print-studio-preview" aria-labelledby="label-preview">
          <div className="print-studio-preview-bar">
            <h2 id="label-preview">Sheet preview</h2>
            <div className="print-studio-pages">
              <button type="button" className="icon-button" aria-label="Previous sheet" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={17} /></button>
              <span>{totalSheets ? `${currentPage + 1} / ${totalSheets}` : "—"}</span>
              <button type="button" className="icon-button" aria-label="Next sheet" disabled={currentPage + 1 >= totalSheets} onClick={() => setPage(currentPage + 1)}><ChevronRight size={17} /></button>
            </div>
          </div>
          <div className="print-studio-preview-area">
            <canvas ref={previewRef} width={Math.round(width * 2)} height={Math.round(height * 2)}
              style={{ width: `min(100%, ${width / height * 500}px)` }}
              role="img" aria-label={label && onSheet ? `Sheet preview with ${onSheet} ${onSheet === 1 ? "label" : "labels"}` : "Blank label sheet preview"} />
          </div>
          <div className="print-studio-preview-footer" aria-live="polite">
            {sheet && <span>{perSheet} {perSheet === 1 ? "label" : "labels"} per sheet · {totalSheets} {totalSheets === 1 ? "sheet" : "sheets"}</span>}
            {(error || exportError) && <span className="print-studio-error">{error || exportError}</span>}
            {exported && !error && <span>PDF download started.</span>}
          </div>
        </section>
      </div>
    </div>
  );
}
