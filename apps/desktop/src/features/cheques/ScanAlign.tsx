import { useState } from "react";
import { analyseChequeScan, type ScanSuggestion } from "./chequeScanGeometry";
import { validLayout, type ChequeLayout } from "./model";
export function ScanAlign({
  layout,
  onApply,
}: {
  layout: ChequeLayout;
  onApply: (layout: ChequeLayout, reference: string) => void;
}) {
  const [image, setImage] = useState(""),
    [crop, setCrop] = useState({ left: 0, top: 0, right: 100, bottom: 100 }),
    [suggestion, setSuggestion] = useState<ScanSuggestion | null>(null),
    [cropped, setCropped] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [review, setReview] = useState(false);
  const candidate = suggestion
    ? {
        ...layout,
        fields: { ...layout.fields, ...suggestion.fields },
        dateSpacing: suggestion.dateSpacing ?? layout.dateSpacing,
      }
    : layout;
  async function load(file?: File) {
    if (!file) return;
    setMessage("");
    setSuggestion(null);
    setReview(false);
    try {
      if (
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 10000000
      )
        throw Error("Choose a PNG, JPEG or WebP scan below 10 MB.");
      const reader = new FileReader();
      reader.onload = () => {
        setImage(String(reader.result));
        setCrop({ left: 0, top: 0, right: 100, bottom: 100 });
      };
      reader.readAsDataURL(file);
    } catch (e) {
      setMessage(String((e as Error).message));
    }
  }
  async function analyse() {
    setBusy(true);
    setSuggestion(null);
    setReview(false);
    try {
      const source = new Image();
      source.src = image;
      await source.decode();
      const sx = (source.naturalWidth * crop.left) / 100,
        sy = (source.naturalHeight * crop.top) / 100,
        sw = (source.naturalWidth * (crop.right - crop.left)) / 100,
        sh = (source.naturalHeight * (crop.bottom - crop.top)) / 100;
      if (
        sw < 200 ||
        sh < 80 ||
        Math.abs(sw / sh - layout.width / layout.height) > 0.35
      )
        throw Error(
          "Crop tightly to the cheque leaf only, excluding the counterfoil. Use a straight scan, not an angled photo.",
        );
      const canvas = document.createElement("canvas");
      canvas.width = Math.min(1200, Math.round(sw));
      canvas.height = Math.round((canvas.width * sh) / sw);
      const context = canvas.getContext("2d");
      if (!context) throw Error("Image analysis unavailable.");
      context.drawImage(
        source,
        sx,
        sy,
        sw,
        sh,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      const result = analyseChequeScan(
        context.getImageData(0, 0, canvas.width, canvas.height).data,
        canvas.width,
        canvas.height,
        layout,
      );
      setCropped(canvas.toDataURL("image/png"));
      setSuggestion(result);
      setMessage(
        result.found.length
          ? `Suggested ${result.found.join(", ")}. Inspect the highlighted positions before applying.`
          : "No reliable lines found. Use manual field placement; no positions were changed.",
      );
    } catch (e) {
      setMessage(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="cheque-scan-align">
      <summary>Scan-based auto-align · local & private</summary>
      <p>
        Upload a clear blank cheque scan. Crop to the leaf edges; exclude the
        BOC counterfoil. This detects printed rules/boxes, not the position
        inside your printer.
      </p>
      <input
        aria-label="Auto-align cheque scan"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          void load(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {image && (
        <>
          <img
            src={image}
            alt="Source cheque scan"
            style={{ width: "100%", maxHeight: 180, objectFit: "contain" }}
          />
          <div className="cheque-two">
            {(["left", "top", "right", "bottom"] as const).map((k) => (
              <label key={k}>
                Crop {k} · %
                <input
                  aria-label={`Scan crop ${k}`}
                  type="number"
                  min="0"
                  max="100"
                  value={crop[k]}
                  onChange={(e) => {
                    setCrop({
                      ...crop,
                      [k]: Math.max(0, Math.min(100, +e.target.value)),
                    });
                    setSuggestion(null);
                    setReview(false);
                  }}
                />
              </label>
            ))}
          </div>
          <button disabled={busy} onClick={() => void analyse()}>
            {busy ? "Analysing scan…" : "Detect field positions"}
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {suggestion && (
        <>
          <svg
            role="img"
            aria-label="Suggested scan alignment"
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ width: "100%" }}
          >
            <image
              href={cropped}
              width={layout.width}
              height={layout.height}
              preserveAspectRatio="none"
            />
            {suggestion.found.map((k) => {
              const p = candidate.fields[k as keyof typeof candidate.fields];
              return (
                <g key={k}>
                  <rect
                    x={p.x}
                    y={p.y - 5}
                    width={p.width}
                    height="6"
                    fill="#37ab7440"
                    stroke="#146b51"
                    strokeWidth=".3"
                  />
                  <text x={p.x} y={p.y - 6} fill="#146b51" fontSize="2.6">
                    {k.toUpperCase()}
                  </text>
                </g>
              );
            })}
          </svg>
          {suggestion.notes.map((n) => (
            <small key={n}>{n}</small>
          ))}
          <label className="cheque-check">
            <input
              type="checkbox"
              checked={review}
              onChange={(e) => setReview(e.target.checked)}
            />{" "}
            I checked the highlighted fields against this scan
          </label>
          <button
            disabled={
              !review || !suggestion.found.length || !validLayout(candidate)
            }
            onClick={() => {
              onApply(candidate, cropped);
              setMessage(
                "Suggested fields applied. Check text fit in the live preview and print a new alignment test. Printer offsets were preserved.",
              );
              setReview(false);
            }}
          >
            Apply reviewed scan alignment
          </button>
        </>
      )}
    </details>
  );
}
