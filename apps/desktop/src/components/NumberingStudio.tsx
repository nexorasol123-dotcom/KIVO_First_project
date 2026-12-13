import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { ArrowDownToLine, ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { Button } from "./ui";
import {
  fitArtwork,
  formatSerial,
  maxSerials,
  numberedPdf,
  pageSizes,
  pointsPerMillimeter,
  sheetLayout,
  sheetSerialIndices,
  type Artwork,
  type NumberingOrder,
} from "../numbering";
import "./numbering-studio.css";

const initialFields = {
  start: "1",
  count: "25",
  step: "1",
  digits: "4",
  prefix: "",
  suffix: "",
  left: "15",
  top: "15",
  fontSize: "18",
  columns: "1",
  rows: "1",
  margin: "5",
  gap: "3",
  itemWidth: "",
  itemHeight: "",
  artworkScale: "100",
};

const readNumber = (input: string) => input.trim() ? Number(input) : NaN;
const optionalPoints = (input: string) => input.trim() ? readNumber(input) * pointsPerMillimeter : undefined;
const validInteger = (value: number, min: number, max: number) =>
  Number.isSafeInteger(value) && value >= min && value <= max;

type LoadedArtwork = Artwork & { name: string; canvas: HTMLCanvasElement };

async function loadArtwork(file: File): Promise<LoadedArtwork> {
  if (!/\.(?:png|jpe?g)$/i.test(file.name) || !["", "image/png", "image/jpeg"].includes(file.type)) {
    throw new Error("Choose a PNG or JPEG file.");
  }
  if (file.size > 20 * 1024 * 1024) throw new Error("Choose an image smaller than 20 MB.");
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 3600 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the artwork.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error("Could not prepare the artwork."));
      }, "image/jpeg", 0.96);
    });
    return { name: file.name, canvas, width: canvas.width, height: canvas.height, jpeg: await jpeg.arrayBuffer() };
  } finally {
    image.close();
  }
}

export default function NumberingStudio() {
  const [fields, setFields] = useState(initialFields);
  const [order, setOrder] = useState<NumberingOrder>("sheet");
  const [paper, setPaper] = useState<keyof typeof pageSizes>("A4");
  const [landscape, setLandscape] = useState(false);
  const [artwork, setArtwork] = useState<LoadedArtwork>();
  const [loading, setLoading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [exported, setExported] = useState(false);
  const [previewPage, setPreviewPage] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shortSide, longSide] = pageSizes[paper];
  const [widthMm, heightMm] = landscape ? [longSide, shortSide] : [shortSide, longSide];
  const width = widthMm * pointsPerMillimeter;
  const height = heightMm * pointsPerMillimeter;
  const columns = readNumber(fields.columns);
  const rows = readNumber(fields.rows);
  const margin = readNumber(fields.margin) * pointsPerMillimeter;
  const gap = readNumber(fields.gap) * pointsPerMillimeter;
  const itemWidth = optionalPoints(fields.itemWidth);
  const itemHeight = optionalPoints(fields.itemHeight);
  const sheet = useMemo(
    () => sheetLayout({ width, height, columns, rows, margin, gap, itemWidth, itemHeight }),
    [width, height, columns, rows, margin, gap, itemWidth, itemHeight],
  );
  const scale = readNumber(fields.artworkScale) / 100;
  const scaleValid = !artwork || (Number.isFinite(scale) && scale >= 0.01 && scale <= 1);
  const artworkWidthMm = artwork && sheet && scaleValid
    ? fitArtwork(sheet.cellWidth, sheet.cellHeight, artwork.width, artwork.height, scale).width / pointsPerMillimeter
    : null;
  const preset = `${columns}×${rows}`;
  const presetValue = ["1×1", "2×3", "2×5"].includes(preset) ? preset : "custom";
  const { prefix, suffix } = fields;
  const [start, count, step, digits, left, top, fontSize] = [
    fields.start, fields.count, fields.step, fields.digits, fields.left, fields.top, fields.fontSize,
  ].map(readNumber);
  const last = start + (count - 1) * step;
  const seriesValid = validInteger(start, 0, Number.MAX_SAFE_INTEGER) &&
    validInteger(count, 1, maxSerials) && validInteger(step, 1, Number.MAX_SAFE_INTEGER) &&
    validInteger(digits, 1, 16) && Number.isSafeInteger(last);
  const affixesValid = /^[\x20-\x7e]*$/.test(prefix + suffix);
  const firstSerial = seriesValid ? formatSerial(start, digits, prefix, suffix) : "";
  const lastSerial = seriesValid ? formatSerial(last, digits, prefix, suffix) : "";
  const perSheet = sheet?.cells.length ?? 0;
  const sheetCount = seriesValid && perSheet ? Math.ceil(count / perSheet) : 0;
  const currentPage = sheetCount ? Math.min(previewPage, sheetCount - 1) : 0;
  const previewItems = useMemo(
    () => sheetCount ? sheetSerialIndices(currentPage, count, perSheet, order) : [],
    [currentPage, count, perSheet, order, sheetCount],
  );
  const firstPreviewSerial = previewItems.length && affixesValid
    ? formatSerial(start + previewItems[0] * step, digits, prefix, suffix)
    : "";
  const x = left * pointsPerMillimeter;
  // Top is the upper edge of the nominal text box. Canvas and PDF share the baseline.
  const baseline = top * pointsPerMillimeter + fontSize;
  const positionValid = !!sheet && Number.isFinite(left) && left >= 0 && x < sheet.cellWidth &&
    Number.isFinite(top) && top >= 0 && baseline + fontSize * 0.24 <= sheet.cellHeight &&
    validInteger(fontSize, 6, 96);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    if (!sheet) {
      setOverflow(false);
      return;
    }
    const fitted = artwork && scaleValid && fitArtwork(sheet.cellWidth, sheet.cellHeight, artwork.width, artwork.height, scale);
    context.font = `${fontSize}px Arial, sans-serif`;
    context.fillStyle = "#000";
    context.strokeStyle = "#8e97ad";
    context.lineWidth = 0.65;
    context.setLineDash([3, 3]);
    sheet.cells.forEach((cell, index) => {
      if (index < previewItems.length) {
        if (fitted && artwork) {
          context.drawImage(artwork.canvas, cell.x + fitted.x, cell.y + fitted.y, fitted.width, fitted.height);
        }
        if (positionValid && affixesValid) {
          const serial = formatSerial(start + previewItems[index] * step, digits, prefix, suffix);
          context.fillText(serial, cell.x + x, cell.y + baseline);
        }
      }
      context.strokeRect(cell.x, cell.y, sheet.cellWidth, sheet.cellHeight);
    });
    setOverflow(positionValid && affixesValid && x + context.measureText(lastSerial).width > sheet.cellWidth);
  }, [artwork, affixesValid, baseline, digits, fontSize, height, lastSerial, positionValid, prefix, previewItems, scale, scaleValid, sheet, start, step, suffix, width, x]);

  const error = !seriesValid ? `Enter a valid start, step, digit width and a quantity of 1–${maxSerials}.`
    : !affixesValid ? "Use printable English letters, numbers or symbols in the prefix and suffix."
    : !sheet ? "Use 1–10 rows and columns, and reduce the item size, margin or gap until the grid fits on the sheet."
    : !scaleValid ? "Enter an artwork scale of 1–100%."
    : !positionValid ? "Set the number position within an item and use a font size of 6–96 pt."
    : overflow ? "The serial extends past the item's right edge. Move it left or reduce the font size."
    : "";

  function setField(name: keyof typeof initialFields, value: string) {
    setFields((previous) => ({ ...previous, [name]: value }));
    setExported(false);
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    setLoading(true);
    setUploadError("");
    setExported(false);
    try {
      setArtwork(await loadArtwork(file));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not open the artwork.");
    } finally {
      setLoading(false);
    }
  }

  function placeSerial(event: MouseEvent<HTMLCanvasElement>) {
    if (!sheet) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const sheetX = (event.clientX - bounds.left) / bounds.width * width;
    const sheetY = (event.clientY - bounds.top) / bounds.height * height;
    const cell = sheet.cells.find(({ x, y }) =>
      sheetX >= x && sheetX < x + sheet.cellWidth && sheetY >= y && sheetY < y + sheet.cellHeight,
    );
    if (!cell) return;
    setFields((previous) => ({
      ...previous,
      left: ((sheetX - cell.x) / pointsPerMillimeter).toFixed(1),
      top: ((sheetY - cell.y) / pointsPerMillimeter).toFixed(1),
    }));
    setExported(false);
  }

  function download() {
    if (error || loading || !sheet) return;
    const serials = Array.from({ length: count }, (_, index) => formatSerial(start + index * step, digits, prefix, suffix));
    const pdf = numberedPdf(sheet, { x, baseline, fontSize }, serials, { artwork, artworkScale: scale, order });
    const url = URL.createObjectURL(pdf);
    const link = document.createElement("a");
    link.href = url;
    link.download = `numbering-${start}-${last}.pdf`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExported(true);
  }

  const numericField = (
    name: keyof typeof initialFields,
    title: string,
    min: number,
    max: number,
    precision = 1,
    placeholder?: string,
  ) => (
    <label>
      {title}
      <input
        type="number"
        value={fields[name]}
        min={min}
        max={max}
        step={precision}
        placeholder={placeholder}
        onChange={(event) => setField(name, event.target.value)}
      />
    </label>
  );

  return (
    <div className="numbering-studio">
      <div className="page-heading">
        <div>
          <h1>Numbering Studio<span className="heading-dot">.</span></h1>
          <p>Create sequentially numbered bills, receipts and forms.</p>
        </div>
        <Button className="numbering-download" onClick={download} disabled={!!error || loading}>
          <ArrowDownToLine size={16} /> Download PDF
        </Button>
      </div>
      <div className="numbering-layout">
        <div className="numbering-settings">
          <section className="card numbering-card" aria-labelledby="numbering-series">
            <h2 id="numbering-series">Number sequence</h2>
            <div className="numbering-fields">
              {numericField("start", "Start number", 0, Number.MAX_SAFE_INTEGER)}
              {numericField("count", "Total items", 1, maxSerials)}
              {numericField("step", "Increment", 1, Number.MAX_SAFE_INTEGER)}
              {numericField("digits", "Minimum digits", 1, 16)}
              <label>
                Prefix
                <input value={prefix} onChange={(event) => setField("prefix", event.target.value)} maxLength={30} placeholder="INV-" />
              </label>
              <label>
                Suffix
                <input value={suffix} onChange={(event) => setField("suffix", event.target.value)} maxLength={30} />
              </label>
              <label className="numbering-field-wide">
                Numbering order
                <select value={order} aria-describedby="numbering-order-help" onChange={(event) => {
                  setOrder(event.target.value as NumberingOrder);
                  setExported(false);
                }}>
                  <option value="sheet">Sheet by sheet</option>
                  <option value="cut-stack">Cut &amp; stack</option>
                </select>
              </label>
            </div>
            <p id="numbering-order-help" className="numbering-help">
              {order === "cut-stack"
                ? "Numbers continue in the same position across sheets. After cutting the stack, collect piles left to right, starting with the top row."
                : "Numbers run left to right across each row before continuing onto the next sheet."}
            </p>
            {seriesValid && affixesValid && (
              <div className="numbering-range"><span>First <b>{firstSerial}</b></span><span>Last <b>{lastSerial}</b></span></div>
            )}
          </section>
          <section className="card numbering-card" aria-labelledby="numbering-paper">
            <h2 id="numbering-paper">Paper layout</h2>
            <div className="numbering-fields">
              <label>
                Paper size
                <select value={paper} onChange={(event) => {
                  setPaper(event.target.value as keyof typeof pageSizes);
                  setExported(false);
                }}>
                  {Object.keys(pageSizes).map((size) => <option key={size}>{size}</option>)}
                </select>
              </label>
              <label>
                Orientation
                <select value={landscape ? "landscape" : "portrait"} onChange={(event) => {
                  setLandscape(event.target.value === "landscape");
                  setExported(false);
                }}>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
              <label className="numbering-field-wide">
                Items per sheet
                <select value={presetValue} onChange={(event) => {
                  const [columns, rows] = event.target.value.split("×");
                  setFields((previous) => ({ ...previous, columns, rows }));
                  setPreviewPage(0);
                  setExported(false);
                }}>
                  <option value="1×1">1 item · 1 column × 1 row</option>
                  <option value="2×3">6 items · 2 columns × 3 rows</option>
                  <option value="2×5">10 items · 2 columns × 5 rows</option>
                  <option value="custom" disabled>Custom grid</option>
                </select>
              </label>
              {numericField("columns", "Columns", 1, 10)}
              {numericField("rows", "Rows", 1, 10)}
              {numericField("margin", "Sheet margin (mm)", 0, Math.min(widthMm, heightMm) / 2, 0.1)}
              {numericField("gap", "Gap (mm)", 0, Math.max(widthMm, heightMm), 0.1)}
              {numericField("itemWidth", "Item width (mm)", 0.1, widthMm, 0.1, "Auto")}
              {numericField("itemHeight", "Item height (mm)", 0.1, heightMm, 0.1, "Auto")}
            </div>
            <p className="numbering-help">Clear the item dimensions to fit the grid to the sheet.</p>
          </section>
          <section className="card numbering-card" aria-labelledby="numbering-artwork">
            <h2 id="numbering-artwork">Background artwork</h2>
            <label className="numbering-upload">
              <ImagePlus size={16} /> {loading ? "Loading artwork…" : artwork ? "Replace artwork" : "Choose PNG or JPEG"}
              <input
                type="file"
                accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                disabled={loading}
                onChange={(event) => {
                  void upload(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            {artwork && (
              <>
                <div className="numbering-file">
                  <span>{artwork.name}</span>
                  <button type="button" className="icon-button" aria-label="Remove artwork" disabled={loading} onClick={() => {
                    setArtwork(undefined);
                    setUploadError("");
                    setExported(false);
                  }}>
                    <X size={16} />
                  </button>
                </div>
                <div className="numbering-fields">
                  {numericField("artworkScale", "Artwork scale (%)", 1, 100, 0.1)}
                </div>
                {artworkWidthMm !== null && (
                  <p className="numbering-help">
                    Artwork on paper: {artworkWidthMm.toFixed(2)} × {(artworkWidthMm * artwork.height / artwork.width).toFixed(2)} mm
                  </p>
                )}
              </>
            )}
            {uploadError && <p className="numbering-error" role="alert">{uploadError}</p>}
          </section>
          <section className="card numbering-card" aria-labelledby="numbering-placement">
            <h2 id="numbering-placement">Number placement within each item</h2>
            <div className="numbering-fields">
              {numericField("left", "From left (mm)", 0, (sheet?.cellWidth ?? width) / pointsPerMillimeter, 0.1)}
              {numericField("top", "From top (mm)", 0, (sheet?.cellHeight ?? height) / pointsPerMillimeter, 0.1)}
              {numericField("fontSize", "Font size (pt)", 6, 96)}
            </div>
          </section>
        </div>
        <section className="card numbering-preview" aria-labelledby="numbering-preview">
          <div className="numbering-preview-bar">
            <div>
              <h2 id="numbering-preview">Sheet preview</h2>
              <p>Click inside any item to set the number position for all items.</p>
            </div>
            <div className="numbering-pages">
              <button type="button" className="icon-button" aria-label="Previous sheet" disabled={currentPage === 0} onClick={() => setPreviewPage(currentPage - 1)}><ChevronLeft size={17} /></button>
              <span>{sheetCount ? `${currentPage + 1} / ${sheetCount}` : "—"}</span>
              <button type="button" className="icon-button" aria-label="Next sheet" disabled={currentPage + 1 >= sheetCount} onClick={() => setPreviewPage(currentPage + 1)}><ChevronRight size={17} /></button>
            </div>
          </div>
          <div className="numbering-preview-area">
            <canvas ref={canvasRef} width={Math.round(width * 2)} height={Math.round(height * 2)}
              style={{ width: `min(100%, ${width / height * 500}px)` }} onClick={placeSerial}
              role="img" aria-label={firstPreviewSerial ? `Sheet preview with ${previewItems.length} items starting at ${firstPreviewSerial}` : "Blank sheet preview"} />
          </div>
          <div className="numbering-preview-footer" aria-live="polite">
            {sheet && (
              <span>
                {perSheet} {perSheet === 1 ? "item" : "items"} per sheet · {sheetCount} {sheetCount === 1 ? "sheet" : "sheets"} · {Number((sheet.cellWidth / pointsPerMillimeter).toFixed(2))} × {Number((sheet.cellHeight / pointsPerMillimeter).toFixed(2))} mm per item
              </span>
            )}
            {error && <span className="numbering-error">{error}</span>}
            {exported && !error && <span>PDF download started.</span>}
          </div>
        </section>
      </div>
    </div>
  );
}
