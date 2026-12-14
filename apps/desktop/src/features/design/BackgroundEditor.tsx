import { dataUrlBlob } from "./files";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { downloadFile } from "../certificates/export";
export function BackgroundEditor({
  original,
  processed,
  onApply,
  onClose,
}: {
  original: string;
  processed: string;
  onApply: (png: string) => void;
  onClose: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    originalImage = useRef<HTMLImageElement | null>(null),
    painting = useRef(false),
    last = useRef<{ x: number; y: number } | null>(null);
  const [mode, setMode] = useState<"erase" | "restore">("erase"),
    [brush, setBrush] = useState(35),
    [showOriginal, setShowOriginal] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const a = new Image(),
        b = new Image();
      a.src = original;
      b.src = processed;
      await Promise.all([a.decode(), b.decode()]);
      if (cancelled || !canvas.current) return;
      originalImage.current = a;
      const c = canvas.current;
      c.width = a.naturalWidth;
      c.height = a.naturalHeight;
      c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
    })();
    return () => {
      cancelled = true;
    };
  }, [original, processed]);
  function paint(event: PointerEvent<HTMLCanvasElement>) {
    if (!painting.current || !canvas.current || !originalImage.current) return;
    const c = canvas.current,
      ctx = c.getContext("2d")!,
      r = c.getBoundingClientRect(),
      x = ((event.clientX - r.left) * c.width) / r.width,
      y = ((event.clientY - r.top) * c.height) / r.height;
    const prev = last.current || { x, y },
      distance = Math.hypot(x - prev.x, y - prev.y),
      steps = Math.max(1, Math.ceil(distance / (brush / 4)));
    for (let i = 0; i <= steps; i++) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        prev.x + ((x - prev.x) * i) / steps,
        prev.y + ((y - prev.y) * i) / steps,
        (brush * c.width) / r.width / 2,
        0,
        Math.PI * 2,
      );
      if (mode === "erase") {
        ctx.globalCompositeOperation = "destination-out";
        ctx.fill();
      } else {
        ctx.clip();
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(originalImage.current, 0, 0, c.width, c.height);
      }
      ctx.restore();
    }
    last.current = { x, y };
  }
  const png = () => canvas.current!.toDataURL("image/png");
  return (
    <div className="studio-modal-backdrop">
      <section
        className="studio-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Refine product cutout"
      >
        <header>
          <div>
            <h2>Refine your cutout</h2>
            <p>
              Erase background or restore product details. Your original stays
              intact.
            </p>
          </div>
          <button onClick={onClose}>Close</button>
        </header>
        <div className="studio-toolbar">
          <button
            className={mode === "erase" ? "active" : ""}
            onClick={() => setMode("erase")}
          >
            Erase
          </button>
          <button
            className={mode === "restore" ? "active" : ""}
            onClick={() => setMode("restore")}
          >
            Restore
          </button>
          <label>
            Brush
            <input
              aria-label="Brush size"
              type="range"
              min="4"
              max="150"
              value={brush}
              onChange={(e) => setBrush(+e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={showOriginal}
              onChange={(e) => setShowOriginal(e.target.checked)}
            />{" "}
            Original preview
          </label>
        </div>
        <div className="cutout-area">
          {showOriginal && <img src={original} alt="Original product" />}
          <canvas
            ref={canvas}
            hidden={showOriginal}
            aria-label="Cutout correction canvas"
            onPointerDown={(e) => {
              painting.current = true;
              last.current = null;
              e.currentTarget.setPointerCapture(e.pointerId);
              paint(e);
            }}
            onPointerMove={paint}
            onPointerUp={() => {
              painting.current = false;
              last.current = null;
            }}
            onPointerCancel={() => {
              painting.current = false;
              last.current = null;
            }}
          />
        </div>
        <footer>
          <button
            onClick={() =>
              downloadFile(dataUrlBlob(png()), "product-transparent.png")
            }
          >
            Download transparent PNG
          </button>
          <button
            className="primary"
            onClick={() => {
              onApply(png());
              onClose();
            }}
          >
            Apply cutout
          </button>
        </footer>
      </section>
    </div>
  );
}
