import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import type { CertificateFields } from "./model";
import type { ElementId, ElementLayout } from "./layout";
import { downloadFile } from "./export";
export function SignatureControls({
  fields,
  onImport,
  onRemove,
  onEdit,
  disabled,
  loading,
}: {
  fields: CertificateFields;
  onImport: (
    key: "signature" | "signature2",
    file: File,
    removePaper: boolean,
  ) => void;
  onRemove: (key: "signature" | "signature2") => void;
  onEdit: (id: ElementId, patch: ElementLayout) => void;
  disabled: boolean;
  loading: boolean;
}) {
  const [removePaper, setRemovePaper] = useState(true);
  const si = fields.language === "si";
  return (
    <section className="signature-controls">
      <h3>{si ? "අත්සන් රූප" : "Signature images"}</h3>
      <p>
        {si
          ? "කඩදාසියක අත්සනේ photo එකක් එක් කරන්න. පසුබිම සහ සෙවනැලි ඉවත් කර අත්සන පමණක් PNG ලෙස ගනී."
          : "Upload a signature photo. Extract the ink, remove paper/shadows and crop empty space into a transparent PNG."}
      </p>
      <label className="signature-paper-option">
        <input
          type="checkbox"
          checked={removePaper}
          disabled={disabled}
          onChange={(e) => setRemovePaper(e.target.checked)}
        />
        <span>
          {si
            ? "Photo පසුබිම ඉවත් කර අත්සන පමණක් ගන්න"
            : "Extract signature — remove paper and shadows"}
        </span>
      </label>
      <small className="signature-paper-hint">
        {si
          ? "ඊළඟ PNG/JPG upload එකට යෙදේ. Transparent PNG රූපවල අත්සන සහ transparency රැකේ."
          : "Applies to the next PNG/JPG upload. Already-transparent PNG signatures retain their ink and alpha."}
      </small>
      {(["signature", "signature2"] as const).map((key, index) => (
        <div className="signature-slot" key={key}>
          <span>
            {index === 0
              ? si
                ? "ප්‍රධාන අත්සන"
                : "Primary signature"
              : si
                ? "දෙවන අත්සන"
                : "Second signature"}
          </span>
          <label className="signature-upload">
            {fields[key] ? (
              <img
                src={fields[key]}
                alt={
                  index === 0
                    ? "Primary signature image"
                    : "Second signature image"
                }
              />
            ) : (
              <>
                <ImagePlus size={22} />
                <b>{si ? "අත්සන එක් කරන්න" : "Choose a signature image"}</b>
              </>
            )}
            <small>PNG / JPG · 2 MB</small>
            <input
              aria-label={
                index === 0
                  ? "Upload primary signature"
                  : "Upload second signature"
              }
              type="file"
              accept="image/png,image/jpeg"
              disabled={disabled}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImport(key, file, removePaper);
                e.target.value = "";
              }}
            />
          </label>
          {fields[key] && (
            <div className="signature-result">
              <div className="signature-size-row">
                <label>
                  {si ? "ප්‍රමාණය" : "Size"}
                  <input
                    aria-label={
                      index === 0
                        ? "Primary signature size percent"
                        : "Second signature size percent"
                    }
                    type="range"
                    min="20"
                    max="300"
                    step="5"
                    disabled={disabled}
                    value={Math.round((fields.layout[key]?.scale || 1) * 100)}
                    onChange={(e) =>
                      onEdit(key, { scale: Number(e.target.value) / 100 })
                    }
                  />
                  <span>
                    {Math.round((fields.layout[key]?.scale || 1) * 100)}%
                  </span>
                </label>
                <button
                  aria-label={
                    index === 0
                      ? "Remove primary signature"
                      : "Remove second signature"
                  }
                  disabled={disabled}
                  onClick={() => onRemove(key)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <button
                className="signature-download"
                disabled={disabled}
                onClick={() => {
                  const bytes = Uint8Array.from(
                    atob(fields[key].split(",")[1]),
                    (c) => c.charCodeAt(0),
                  );
                  downloadFile(
                    new Blob([bytes.buffer], { type: "image/png" }),
                    index === 0 ? "signature.png" : "signature-2.png",
                  );
                }}
              >
                {si ? "PNG ලබාගන්න" : "Download PNG"}
              </button>
            </div>
          )}
        </div>
      ))}
      {loading && (
        <div className="signature-processing" role="status">
          <LoaderCircle className="spin" size={14} />
          {si ? "අත්සන සකසමින්…" : "Preparing signature PNG…"}
        </div>
      )}
    </section>
  );
}
