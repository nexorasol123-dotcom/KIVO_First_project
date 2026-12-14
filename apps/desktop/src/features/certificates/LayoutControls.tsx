import { Move, RotateCcw, Type, ZoomIn, Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import {
  elementIds,
  elementLabels,
  scalableElements,
  designElements,
  pointRatio,
  type CertificateLayout,
  type ElementId,
  type ElementLayout,
} from "./layout";
import type { ElementInspection } from "./InteractivePreview";
export function LayoutControls({
  selected,
  onSelect,
  layout,
  onEdit,
  onReset,
  inspection,
  portrait,
  si,
  disabled,
  available,
}: {
  selected: ElementId | null;
  onSelect: (id: ElementId | null) => void;
  layout: CertificateLayout;
  onEdit: (id: ElementId, patch: ElementLayout) => void;
  onReset: (id?: ElementId) => void;
  inspection: ElementInspection | null;
  portrait: boolean;
  si: boolean;
  disabled: boolean;
  available: readonly ElementId[];
}) {
  const image = selected ? scalableElements.includes(selected) : false;
  const style = selected ? layout[selected] || {} : {};
  const ratio = pointRatio(portrait);
  const size =
    Math.round((style.fontSize || inspection?.fontSize || 24) * ratio * 10) /
    10;
  const scale = Math.round((style.scale || 1) * 100);
  const [typedSize, setTypedSize] = useState(String(image ? scale : size));
  useEffect(
    () => setTypedSize(String(image ? scale : size)),
    [selected, image, scale, size],
  );
  function resize(value: number) {
    if (!selected || !Number.isFinite(value)) return;
    onEdit(
      selected,
      image
        ? { scale: Math.max(0.2, Math.min(3, value / 100)) }
        : { fontSize: Math.max(6, Math.min(180, value / ratio)) },
    );
  }
  return (
    <div className="certificate-layout-tools">
      <div className="layout-tools-heading">
        <Move size={14} />
        <span>
          {si
            ? "පෙළ / ලාංඡනය තෝරා අතින් ගෙනයන්න"
            : "Select text or an image. Drag to move."}
        </span>
        <button
          disabled={disabled || !Object.keys(layout).length}
          onClick={() => onReset()}
          title="Reset all sizes and positions"
        >
          <RotateCcw size={12} />
          {si ? "සැලසුම යළි සකසන්න" : "Reset layout"}
        </button>
      </div>
      <fieldset disabled={disabled}>
        <label className="layout-element-select">
          <span>{si ? "අංගය" : "Element"}</span>
          <select
            aria-label="Selected certificate element"
            value={selected || ""}
            onChange={(e) => onSelect((e.target.value as ElementId) || null)}
          >
            <option value="">
              {si ? "අංගයක් තෝරන්න…" : "Click or select an element…"}
            </option>
            {elementIds
              .filter((id) => available.includes(id))
              .map((id) => (
                <option key={id} value={id}>
                  {elementLabels[id][si ? 1 : 0]}
                </option>
              ))}
          </select>
        </label>
        <div className="layout-size-input">
          <span>
            {image ? <ZoomIn size={14} /> : <Type size={14} />}{" "}
            {image
              ? si
                ? "ප්‍රමාණය (%)"
                : "Size (%)"
              : si
                ? "අකුරු ප්‍රමාණය (pt)"
                : "Font size (pt)"}
          </span>
          <div>
            <button
              disabled={!selected}
              onClick={() => resize((image ? scale : size) - (image ? 10 : 1))}
              aria-label="Decrease element size"
            >
              <Minus size={12} />
            </button>
            <input
              aria-label={image ? "Element size percent" : "Font size points"}
              type="number"
              min={image ? 20 : 4.2}
              max={image ? 300 : 126}
              step={image ? 5 : 0.5}
              value={typedSize}
              disabled={!selected}
              onChange={(e) => {
                setTypedSize(e.target.value);
                const value = Number(e.target.value);
                if (
                  e.target.value &&
                  value >= (image ? 20 : 4.2) &&
                  value <= (image ? 300 : 126)
                )
                  resize(value);
              }}
              onBlur={() => {
                if (disabled) return;
                if (!typedSize || !Number.isFinite(Number(typedSize)))
                  setTypedSize(String(image ? scale : size));
                else resize(Number(typedSize));
              }}
            />
            <button
              disabled={!selected}
              onClick={() => resize((image ? scale : size) + (image ? 10 : 1))}
              aria-label="Increase element size"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>
        <button
          className="layout-reset-selected"
          disabled={!selected || !layout[selected]}
          onClick={() => selected && onReset(selected)}
        >
          <RotateCcw size={13} />
          {si ? "අංගය යළි සකසන්න" : "Reset selected"}
        </button>
      </fieldset>
      {selected && image && (
        <div className="design-part-tools">
          {designElements.includes(selected) && (
            <label>
              Element color
              <input
                type="color"
                aria-label="Selected decoration color"
                value={style.color || "#b68d35"}
                disabled={disabled}
                onChange={(e) => onEdit(selected, { color: e.target.value })}
              />
            </label>
          )}
          <label>
            {si ? "කරකැවීම" : "Rotation"}
            <input
              aria-label="Element rotation degrees"
              type="range"
              min="-180"
              max="180"
              step="1"
              disabled={disabled}
              value={style.rotation || 0}
              onChange={(e) =>
                onEdit(selected, { rotation: Number(e.target.value) })
              }
            />
            <span>{style.rotation || 0}°</span>
          </label>
          <label className="element-visibility">
            <input
              aria-label="Show selected element"
              type="checkbox"
              disabled={disabled}
              checked={!style.hidden}
              onChange={(e) => onEdit(selected, { hidden: !e.target.checked })}
            />
            {si ? "අංගය පෙන්වන්න" : "Show element"}
          </label>
        </div>
      )}
      {selected && (
        <p className="layout-keyboard-tip">
          {si
            ? "අංගය තෝරා ඊතල යතුරු මගින් ද ගෙනයන්න. Shift සමග වේගයෙන් ගෙනයන්න."
            : selected && designElements.includes(selected)
              ? "Drag decorative parts freely, including across the page edge. Reset selected restores their original layout."
              : "Click the canvas, then use arrow keys to nudge. Shift + arrows moves faster."}
        </p>
      )}
    </div>
  );
}
