import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { ArrowDownToLine, ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { Button } from "./ui";
import { downloadPdf, jpegArtwork, readPrintArtwork } from "../print-artwork";
import {
  artworkPdf,
  fitArtwork,
  formatSerial,
  maxSerials,
  numberedPdf,
  pageSizes,
  pointsPerMillimeter,
  serialBounds,
  serialBox,
  serialFonts,
  sheetCutLines,
  sheetLayout,
  sheetSerialIndices,
  type Artwork,
  type NumberingOrder,
  type SerialRotation,
  type SerialPlacement,
} from "../print-sheet";
import "./print-studio.css";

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
  borderWidth: "1",
  stubLeft: "35",
  stubTop: "48",
  stubFontSize: "14",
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

type LoadedArtwork = Artwork & Awaited<ReturnType<typeof readPrintArtwork>>;

function measureSerials(font: string, serials: string[]) {
  if (!serials.length) return [];
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return [];
  context.font = font;
  return serials.map((serial) => context.measureText(serial).width);
}

function fitsItem(placement: SerialPlacement, widths: number[], borderWidth: number, sheet: ReturnType<typeof sheetLayout>) {
  if (!sheet || !widths.length) return false;
  const box = serialBounds(placement, Math.max(...widths), borderWidth);
  return box.left >= 0 && box.top >= 0 && box.right <= sheet.cellWidth && box.bottom <= sheet.cellHeight;
}

function drawSerial(
  context: CanvasRenderingContext2D,
  cell: { x: number; y: number },
  placement: SerialPlacement,
  serial: string,
  font: string,
  color: string,
  border?: { color: string; width: number; textWidth: number },
) {
  const { x, baseline, fontSize, rotation = 0 } = placement;
  context.save();
  context.translate(cell.x + x, cell.y + baseline - fontSize);
  context.rotate(rotation * Math.PI / 180);
  if (border) {
    const box = serialBox({ x: 0, baseline: fontSize, fontSize }, border.textWidth, true);
    context.strokeStyle = border.color;
    context.lineWidth = border.width;
    context.setLineDash([]);
    context.strokeRect(box.x, box.y, box.width, box.height);
  }
  context.font = font;
  context.fillStyle = color;
  context.fillText(serial, 0, fontSize);
  context.restore();
}

export default function NumberingStudio() {
  const [fields, setFields] = useState(initialFields);
  const [showNumber, setShowNumber] = useState(true);
  const [font, setFont] = useState<keyof typeof serialFonts>("sans");
  const [bold, setBold] = useState(false);
  const [textColor, setTextColor] = useState("#000000");
  const [showBorder, setShowBorder] = useState(false);
  const [borderColor, setBorderColor] = useState("#000000");
  const [showStub, setShowStub] = useState(false);
  const [stubRotation, setStubRotation] = useState<SerialRotation>(-90);
  const [stubColor, setStubColor] = useState("#000000");
  const [stubBorder, setStubBorder] = useState(true);
  const [cutGuides, setCutGuides] = useState(false);
  const [placementTarget, setPlacementTarget] = useState<"main" | "stub">("main");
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
  const countValid = validInteger(count, 1, maxSerials);
  const seriesValid = validInteger(start, 0, Number.MAX_SAFE_INTEGER) &&
    countValid && validInteger(step, 1, Number.MAX_SAFE_INTEGER) &&
    validInteger(digits, 1, 16) && Number.isSafeInteger(last);
  const affixesValid = /^[\x20-\x7e]*$/.test(prefix + suffix);
  const serials = useMemo(() => showNumber && seriesValid && affixesValid
    ? Array.from({ length: count }, (_, index) => formatSerial(start + index * step, digits, prefix, suffix))
    : [], [affixesValid, count, digits, prefix, seriesValid, showNumber, start, step, suffix]);
  const perSheet = sheet?.cells.length ?? 0;
  const sheetCount = countValid && perSheet ? Math.ceil(count / perSheet) : 0;
  const currentPage = sheetCount ? Math.min(previewPage, sheetCount - 1) : 0;
  const effectiveOrder = showNumber ? order : "sheet";
  const previewItems = useMemo(
    () => sheetCount ? sheetSerialIndices(currentPage, count, perSheet, effectiveOrder) : [],
    [currentPage, count, perSheet, effectiveOrder, sheetCount],
  );
  const firstPreviewSerial = serials[previewItems[0]];
  // Top is the upper edge of the nominal text box. Canvas and PDF share the baseline.
  const placement = useMemo(() => ({ x: left * pointsPerMillimeter, baseline: top * pointsPerMillimeter + fontSize, fontSize }), [left, top, fontSize]);
  const fontPrefix = bold ? "bold" : "normal";
  const canvasFont = `${fontPrefix} ${fontSize}px ${serialFonts[font].css}`;
  const fontValid = validInteger(fontSize, 6, 96);
  const stubLeft = readNumber(fields.stubLeft);
  const stubTop = readNumber(fields.stubTop);
  const stubFontSize = readNumber(fields.stubFontSize);
  const stubEnabled = showNumber && showStub;
  const stubFont = `${fontPrefix} ${stubFontSize}px ${serialFonts[font].css}`;
  const stubFontValid = validInteger(stubFontSize, 6, 96);
  const stubPlacement = useMemo(() => ({
    x: stubLeft * pointsPerMillimeter,
    baseline: stubTop * pointsPerMillimeter + stubFontSize,
    fontSize: stubFontSize,
    rotation: stubRotation,
  }), [stubFontSize, stubLeft, stubRotation, stubTop]);
  const borderWidth = readNumber(fields.borderWidth);
  const borderValid = !showBorder || (Number.isFinite(borderWidth) && borderWidth >= 0.25 && borderWidth <= 8);
  const textWidths = useMemo(() => fontValid ? measureSerials(canvasFont, serials) : [], [canvasFont, fontValid, serials]);
  const stubWidths = useMemo(() => stubEnabled && stubFontValid ? measureSerials(stubFont, serials) : [], [stubEnabled, stubFont, stubFontValid, serials]);
  const positionValid = fitsItem(placement, textWidths, showBorder ? borderWidth : 0, sheet);
  const stubPositionValid = fitsItem(stubPlacement, stubWidths, stubBorder ? 1 : 0, sheet);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    if (!sheet) return;
    const fitted = artwork && scaleValid && fitArtwork(sheet.cellWidth, sheet.cellHeight, artwork.width, artwork.height, scale);
    context.strokeStyle = "#8e97ad";
    context.lineWidth = 0.65;
    context.setLineDash([3, 3]);
    sheet.cells.forEach((cell, index) => {
      if (index < previewItems.length) {
        if (fitted && artwork) {
          context.drawImage(artwork.canvas, cell.x + fitted.x, cell.y + fitted.y, fitted.width, fitted.height);
        }
        const item = previewItems[index];
        const serial = serials[item];
        if (fontValid && borderValid && positionValid && serial) {
          drawSerial(context, cell, placement, serial, canvasFont, textColor, showBorder ? { color: borderColor, width: borderWidth, textWidth: textWidths[item] } : undefined);
        }
        if (stubEnabled && stubFontValid && stubPositionValid && serial) {
          drawSerial(context, cell, stubPlacement, serial, stubFont, stubColor, stubBorder ? { color: stubColor, width: 1, textWidth: stubWidths[item] } : undefined);
        }
      }
      if (!cutGuides) context.strokeRect(cell.x, cell.y, sheet.cellWidth, sheet.cellHeight);
    });
    if (cutGuides) {
      context.strokeStyle = "#737373";
      context.lineWidth = 0.4;
      context.beginPath();
      for (const [x1, y1, x2, y2] of sheetCutLines(sheet, previewItems.length)) {
        context.moveTo(x1, y1);
        context.lineTo(x2, y2);
      }
      context.stroke();
    }
  }, [artwork, borderColor, borderValid, borderWidth, canvasFont, cutGuides, fontValid, height, placement, positionValid, previewItems, scale, scaleValid, serials, sheet, showBorder, stubBorder, stubColor, stubEnabled, stubFont, stubFontValid, stubPlacement, stubPositionValid, stubWidths, textColor, textWidths, width]);

  const error = !countValid ? `Enter a quantity of 1–${maxSerials}.`
    : showNumber && !seriesValid ? "Enter a valid start number, increment and digit width."
    : showNumber && !affixesValid ? "Use printable English letters, numbers or symbols in the prefix and suffix."
    : !sheet ? "Use 1–10 rows and columns, and reduce the item size, margin or gap until the grid fits on the sheet."
    : !scaleValid ? "Enter an artwork scale of 1–100%."
    : !showNumber && !artwork ? "Add artwork or enable serial numbers to download a PDF."
    : showNumber && !fontValid ? "Use a font size of 6–96 pt."
    : showNumber && !borderValid ? "Use a border thickness of 0.25–8 pt."
    : showNumber && !textWidths.length ? "The serial preview could not be prepared."
    : showNumber && !positionValid ? "Move the number inside the item or reduce its font size or border thickness."
    : stubEnabled && !stubFontValid ? "Use a stub font size of 6–96 pt."
    : stubEnabled && (!stubWidths.length || !stubPositionValid) ? "Move the stub number inside the ticket or reduce its font size."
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
      const source = await readPrintArtwork(file);
      setArtwork({ ...source, ...await jpegArtwork(source.canvas) });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not open the artwork.");
    } finally {
      setLoading(false);
    }
  }

  function placeSerial(event: MouseEvent<HTMLCanvasElement>) {
    if (!sheet || !showNumber) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const sheetX = (event.clientX - bounds.left) / bounds.width * width;
    const sheetY = (event.clientY - bounds.top) / bounds.height * height;
    const cell = sheet.cells.find(({ x, y }) =>
      sheetX >= x && sheetX < x + sheet.cellWidth && sheetY >= y && sheetY < y + sheet.cellHeight,
    );
    if (!cell) return;
    const leftField = stubEnabled && placementTarget === "stub" ? "stubLeft" : "left";
    const topField = leftField === "stubLeft" ? "stubTop" : "top";
    setFields((previous) => ({
      ...previous,
      [leftField]: ((sheetX - cell.x) / pointsPerMillimeter).toFixed(1),
      [topField]: ((sheetY - cell.y) / pointsPerMillimeter).toFixed(1),
    }));
    setExported(false);
  }

  function download() {
    if (error || loading || !sheet) return;
    if (showNumber) {
      const border = showBorder ? { color: borderColor, width: borderWidth, textWidths } : undefined;
      const stub = stubEnabled ? {
        placement: stubPlacement,
        style: { font, bold, color: stubColor, border: stubBorder ? { color: stubColor, width: 1, textWidths: stubWidths } : undefined },
      } : undefined;
      const pdf = numberedPdf(sheet, placement, serials, { artwork, artworkScale: scale, order, cutGuides, style: { font, bold, color: textColor, border }, stub });
      downloadPdf(pdf, `numbering-${start}-${last}.pdf`);
    } else if (artwork) {
      downloadPdf(artworkPdf(sheet, count, artwork, scale, cutGuides), "numbering-artwork.pdf");
    }
    setExported(true);
  }

  function setRaffleLayout() {
    setFields((previous) => ({
      ...previous,
      prefix: previous.prefix || "No. ",
      columns: "2", rows: "3", margin: "7", gap: "0", itemWidth: "", itemHeight: "",
      left: "105", top: "6", fontSize: "16", stubLeft: "39", stubTop: "50", stubFontSize: "14",
    }));
    setPaper("A4");
    setLandscape(true);
    setOrder("sheet");
    setShowNumber(true);
    setShowStub(true);
    setFont("sans");
    setBold(true);
    setTextColor("#b91c1c");
    setStubColor("#b91c1c");
    setShowBorder(false);
    setStubBorder(true);
    setStubRotation(-90);
    setCutGuides(true);
    setPlacementTarget("main");
    setPreviewPage(0);
    setExported(false);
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
    <div className="print-studio">
      <div className="page-heading">
        <div>
          <h1>Numbering Studio<span className="heading-dot">.</span></h1>
          <p>Create sequentially numbered bills, receipts and forms.</p>
        </div>
        <Button className="print-studio-download" onClick={download} disabled={!!error || loading}>
          <ArrowDownToLine size={16} /> Download PDF
        </Button>
      </div>
      <div className="print-studio-layout">
        <div className="print-studio-settings">
          <section className="card print-studio-card" aria-labelledby="numbering-series">
            <h2 id="numbering-series">Number sequence</h2>
            <div className="print-studio-fields">
              <label className="print-studio-toggle print-studio-field-wide">
                <input type="checkbox" checked={showNumber} onChange={(event) => {
                  setShowNumber(event.target.checked);
                  setExported(false);
                }} />
                Show serial numbers
              </label>
              {numericField("count", "Total items", 1, maxSerials)}
              {showNumber && (
                <>
                  {numericField("start", "Start number", 0, Number.MAX_SAFE_INTEGER)}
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
                  <label className="print-studio-field-wide">
                    Numbering order
                    <select value={order} aria-describedby="numbering-order-help" onChange={(event) => {
                      setOrder(event.target.value as NumberingOrder);
                      setExported(false);
                    }}>
                      <option value="sheet">Sheet by sheet</option>
                      <option value="cut-stack">Cut &amp; stack</option>
                    </select>
                  </label>
                </>
              )}
            </div>
            {showNumber && (
              <p id="numbering-order-help" className="print-studio-help">
                {order === "cut-stack"
                  ? "Numbers continue in the same position across sheets. After cutting the stack, collect piles left to right, starting with the top row."
                  : "Numbers run left to right across each row before continuing onto the next sheet."}
              </p>
            )}
            {serials.length > 0 && (
              <div className="print-studio-range"><span>First <b>{serials[0]}</b></span><span>Last <b>{serials.at(-1)}</b></span></div>
            )}
          </section>
          {showNumber && (
            <section className="card print-studio-card" aria-labelledby="numbering-placement">
              <h2 id="numbering-placement">Number appearance</h2>
              <div className="print-studio-fields">
                <label>
                  Font family
                  <select value={font} onChange={(event) => {
                    setFont(event.target.value as keyof typeof serialFonts);
                    setExported(false);
                  }}>
                    {Object.entries(serialFonts).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
                  </select>
                </label>
                <label>
                  Font weight
                  <select value={bold ? "bold" : "regular"} onChange={(event) => {
                    setBold(event.target.value === "bold");
                    setExported(false);
                  }}>
                    <option value="regular">Regular</option><option value="bold">Bold</option>
                  </select>
                </label>
                {numericField("fontSize", "Font size (pt)", 6, 96)}
                <label>
                  Number color
                  <input type="color" value={textColor} onChange={(event) => {
                    setTextColor(event.target.value);
                    setExported(false);
                  }} />
                </label>
                {numericField("left", "From left (mm)", 0, (sheet?.cellWidth ?? width) / pointsPerMillimeter, 0.1)}
                {numericField("top", "From top (mm)", 0, (sheet?.cellHeight ?? height) / pointsPerMillimeter, 0.1)}
                <label className="print-studio-toggle print-studio-field-wide">
                  <input type="checkbox" checked={showBorder} onChange={(event) => {
                    setShowBorder(event.target.checked);
                    setExported(false);
                  }} />
                  Border around number
                </label>
                {showBorder && (
                  <>
                    <label>
                      Border color
                      <input type="color" value={borderColor} onChange={(event) => {
                        setBorderColor(event.target.value);
                        setExported(false);
                      }} />
                    </label>
                    {numericField("borderWidth", "Border thickness (pt)", 0.25, 8, 0.25)}
                  </>
                )}
              </div>
            </section>
          )}
          {showNumber && (
            <section className="card print-studio-card" aria-labelledby="numbering-stub">
              <h2 id="numbering-stub">Tear-off stub</h2>
              <div className="print-studio-fields">
                <label className="print-studio-toggle print-studio-field-wide">
                  <input type="checkbox" checked={showStub} onChange={(event) => {
                    setShowStub(event.target.checked);
                    setPlacementTarget(event.target.checked ? "stub" : "main");
                    setExported(false);
                  }} />
                  Repeat the same serial on the stub
                </label>
                {showStub && (
                  <>
                    {numericField("stubLeft", "Stub from left (mm)", 0, (sheet?.cellWidth ?? width) / pointsPerMillimeter, 0.1)}
                    {numericField("stubTop", "Stub from top (mm)", 0, (sheet?.cellHeight ?? height) / pointsPerMillimeter, 0.1)}
                    <label>
                      Stub rotation
                      <select value={stubRotation} onChange={(event) => {
                        setStubRotation(Number(event.target.value) as SerialRotation);
                        setExported(false);
                      }}>
                        <option value="0">Horizontal</option>
                        <option value="90">90° clockwise</option>
                        <option value="-90">90° counterclockwise</option>
                        <option value="180">180°</option>
                      </select>
                    </label>
                    {numericField("stubFontSize", "Stub font size (pt)", 6, 96)}
                    <label>
                      Stub number color
                      <input type="color" value={stubColor} onChange={(event) => {
                        setStubColor(event.target.value);
                        setExported(false);
                      }} />
                    </label>
                    <label className="print-studio-toggle print-studio-field-wide">
                      <input type="checkbox" checked={stubBorder} onChange={(event) => {
                        setStubBorder(event.target.checked);
                        setExported(false);
                      }} />
                      Border around stub number
                    </label>
                  </>
                )}
              </div>
            </section>
          )}
          <section className="card print-studio-card" aria-labelledby="numbering-paper">
            <h2 id="numbering-paper">Paper layout</h2>
            <div className="print-studio-fields">
              <Button className="print-studio-field-wide" onClick={setRaffleLayout}>Use 6-up raffle ticket layout</Button>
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
              <label className="print-studio-field-wide">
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
              <label className="print-studio-toggle print-studio-field-wide">
                <input type="checkbox" checked={cutGuides} onChange={(event) => {
                  setCutGuides(event.target.checked);
                  setExported(false);
                }} />
                Print cut guides
              </label>
            </div>
            <p className="print-studio-help">Clear the item dimensions to fit the grid to the sheet.</p>
          </section>
          <section className="card print-studio-card" aria-labelledby="numbering-artwork">
            <h2 id="numbering-artwork">Background artwork</h2>
            <label className="print-studio-upload">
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
                <div className="print-studio-file">
                  <span>{artwork.name}</span>
                  <button type="button" className="icon-button" aria-label="Remove artwork" disabled={loading} onClick={() => {
                    setArtwork(undefined);
                    setUploadError("");
                    setExported(false);
                  }}>
                    <X size={16} />
                  </button>
                </div>
                <div className="print-studio-fields">
                  {numericField("artworkScale", "Artwork scale (%)", 1, 100, 0.1)}
                </div>
                {artworkWidthMm !== null && (
                  <p className="print-studio-help">
                    Artwork on paper: {artworkWidthMm.toFixed(2)} × {(artworkWidthMm * artwork.height / artwork.width).toFixed(2)} mm
                  </p>
                )}
              </>
            )}
            {uploadError && <p className="print-studio-error" role="alert">{uploadError}</p>}
          </section>
        </div>
        <section className="card print-studio-preview" aria-labelledby="numbering-preview">
          <div className="print-studio-preview-bar">
            <div>
              <h2 id="numbering-preview">Sheet preview</h2>
              {showNumber && <p>Click inside any item to set the number position for all items.</p>}
            </div>
            <div className="print-studio-pages">
              <button type="button" className="icon-button" aria-label="Previous sheet" disabled={currentPage === 0} onClick={() => setPreviewPage(currentPage - 1)}><ChevronLeft size={17} /></button>
              <span>{sheetCount ? `${currentPage + 1} / ${sheetCount}` : "—"}</span>
              <button type="button" className="icon-button" aria-label="Next sheet" disabled={currentPage + 1 >= sheetCount} onClick={() => setPreviewPage(currentPage + 1)}><ChevronRight size={17} /></button>
            </div>
          </div>
          {stubEnabled && (
            <div className="print-studio-preview-bar print-studio-placement-controls">
              <label>
                Place on preview
                <select value={placementTarget} onChange={(event) => setPlacementTarget(event.target.value as "main" | "stub")}>
                  <option value="main">Main number</option>
                  <option value="stub">Stub number</option>
                </select>
              </label>
            </div>
          )}
          <div className="print-studio-preview-area">
            <canvas className={showNumber ? "print-studio-placement-target" : undefined} ref={canvasRef} width={Math.round(width * 2)} height={Math.round(height * 2)}
              style={{ width: `min(100%, ${width / height * 500}px)` }} onClick={placeSerial}
              role="img" aria-label={firstPreviewSerial
                ? `Sheet preview with ${previewItems.length} items starting at ${firstPreviewSerial}`
                : artwork && previewItems.length ? `Sheet preview with ${previewItems.length} artwork copies` : "Blank sheet preview"} />
          </div>
          <div className="print-studio-preview-footer" aria-live="polite">
            {sheet && (
              <span>
                {perSheet} {perSheet === 1 ? "item" : "items"} per sheet · {sheetCount} {sheetCount === 1 ? "sheet" : "sheets"} · {Number((sheet.cellWidth / pointsPerMillimeter).toFixed(2))} × {Number((sheet.cellHeight / pointsPerMillimeter).toFixed(2))} mm per item
              </span>
            )}
            {error && <span className="print-studio-error">{error}</span>}
            {exported && !error && <span>PDF download started.</span>}
          </div>
        </section>
      </div>
    </div>
  );
}
