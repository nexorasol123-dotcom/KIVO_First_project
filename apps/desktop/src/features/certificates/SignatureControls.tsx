import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import type { CertificateFields } from "./model";
import type { ElementId, ElementLayout } from "./layout";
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
          ? "PNG හෝ JPG අත්සනක් එක් කරන්න. JPG රූපය PNG බවට පරිවර්තනය වේ."
          : "Add PNG or JPG signatures. JPG files are converted to PNG on this device."}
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
            ? "JPG හි සුදු කඩදාසි පසුබිම ඉවත් කරන්න"
            : "Remove white paper from JPG uploads"}
        </span>
      </label>
      <small className="signature-paper-hint">
        {si
          ? "ඊළඟ JPG upload එකට යෙදේ. PNG හි transparency වෙනස් නොවේ."
          : "Applies to the next JPG upload. Existing PNG transparency stays intact."}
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
