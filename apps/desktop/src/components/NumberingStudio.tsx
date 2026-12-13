import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowDownToLine, ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { Button } from "./ui";
import {
  fitArtwork,
  formatSerial,
  maxPages,
  numberedPdf,
  pageSizes,
  pointsPerMillimeter,
  type Artwork,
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
};

const readNumber = (input: string) => input.trim() ? Number(input) : NaN;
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
  const { prefix, suffix } = fields;
  const [start, count, step, digits, left, top, fontSize] = [
    fields.start, fields.count, fields.step, fields.digits, fields.left, fields.top, fields.fontSize,
  ].map(readNumber);
  const last = start + (count - 1) * step;
  const seriesValid = validInteger(start, 0, Number.MAX_SAFE_INTEGER) &&
    validInteger(count, 1, maxPages) && validInteger(step, 1, Number.MAX_SAFE_INTEGER) &&
    validInteger(digits, 1, 16) && Number.isSafeInteger(last);
  const affixesValid = /^[\x20-\x7e]*$/.test(prefix + suffix);
  const firstSerial = seriesValid ? formatSerial(start, digits, prefix, suffix) : "";
  const lastSerial = seriesValid ? formatSerial(last, digits, prefix, suffix) : "";
  const currentPage = seriesValid ? Math.min(previewPage, count - 1) : 0;
  const previewSerial = seriesValid && affixesValid ? formatSerial(start + currentPage * step, digits, prefix, suffix) : "";
  const x = left * pointsPerMillimeter;
  // Top is the upper edge of the nominal text box. Canvas and PDF share the baseline.
  const baseline = top * pointsPerMillimeter + fontSize;
  const positionValid = Number.isFinite(left) && left >= 0 && left < widthMm &&
    Number.isFinite(top) && top >= 0 && baseline + fontSize * 0.24 <= height &&
    validInteger(fontSize, 6, 96);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    if (artwork) {
      const fitted = fitArtwork(width, height, artwork.width, artwork.height);
      context.drawImage(artwork.canvas, fitted.x, fitted.y, fitted.width, fitted.height);
    }
    if (!positionValid || !previewSerial) {
      setOverflow(false);
      return;
    }
    context.font = `${fontSize}px Arial, sans-serif`;
    context.fillStyle = "#000";
    context.fillText(previewSerial, x, baseline);
    setOverflow(x + context.measureText(lastSerial).width > width);
  }, [artwork, baseline, fontSize, height, lastSerial, positionValid, previewSerial, width, x]);

  const error = !seriesValid ? `Enter a valid start, step, digit width and a quantity of 1–${maxPages}.`
    : !affixesValid ? "Use printable English letters, numbers or symbols in the prefix and suffix."
    : !positionValid ? "Set the position within the page and use a font size of 6–96 pt."
    : overflow ? "The serial extends past the right edge. Move it left or reduce the font size."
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
    const bounds = event.currentTarget.getBoundingClientRect();
    setFields((previous) => ({
      ...previous,
      left: ((event.clientX - bounds.left) / bounds.width * widthMm).toFixed(1),
      top: ((event.clientY - bounds.top) / bounds.height * heightMm).toFixed(1),
    }));
    setExported(false);
  }

  function download() {
    if (error || loading) return;
    const serials = Array.from({ length: count }, (_, index) => formatSerial(start + index * step, digits, prefix, suffix));
    const pdf = numberedPdf({ width, height, x, baseline, fontSize }, serials, artwork);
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
  ) => (
    <label>
      {title}
      <input
        type="number"
        value={fields[name]}
        min={min}
        max={max}
        step={precision}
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
              {numericField("count", "Quantity", 1, maxPages)}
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
            </div>
            {seriesValid && affixesValid && (
              <div className="numbering-range"><span>First <b>{firstSerial}</b></span><span>Last <b>{lastSerial}</b></span></div>
            )}
          </section>
          <section className="card numbering-card" aria-labelledby="numbering-paper">
            <h2 id="numbering-paper">Page and placement</h2>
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
              {numericField("left", "From left (mm)", 0, widthMm, 0.1)}
              {numericField("top", "From top (mm)", 0, heightMm, 0.1)}
              {numericField("fontSize", "Font size (pt)", 6, 96)}
            </div>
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
            )}
            {uploadError && <p className="numbering-error" role="alert">{uploadError}</p>}
          </section>
        </div>
        <section className="card numbering-preview" aria-labelledby="numbering-preview">
          <div className="numbering-preview-bar">
            <div>
              <h2 id="numbering-preview">Page preview</h2>
              <p>Click the page or enter measurements to place the number.</p>
            </div>
            <div className="numbering-pages">
              <button type="button" className="icon-button" aria-label="Previous page" disabled={currentPage === 0} onClick={() => setPreviewPage(currentPage - 1)}><ChevronLeft size={17} /></button>
              <span>{seriesValid ? `${currentPage + 1} / ${count}` : "—"}</span>
              <button type="button" className="icon-button" aria-label="Next page" disabled={!seriesValid || currentPage + 1 >= count} onClick={() => setPreviewPage(currentPage + 1)}><ChevronRight size={17} /></button>
            </div>
          </div>
          <div className="numbering-preview-area">
            <canvas ref={canvasRef} width={Math.round(width * 2)} height={Math.round(height * 2)}
              style={{ width: `min(100%, ${width / height * 500}px)` }} onClick={placeSerial}
              role="img" aria-label={previewSerial ? `Page preview with serial ${previewSerial}` : "Blank page preview"} />
          </div>
          <div className="numbering-preview-footer" aria-live="polite">
            <span>{widthMm} × {heightMm} mm · One serial per page</span>
            {error && <span className="numbering-error">{error}</span>}
            {exported && !error && <span>PDF download started.</span>}
          </div>
        </section>
      </div>
    </div>
  );
}
