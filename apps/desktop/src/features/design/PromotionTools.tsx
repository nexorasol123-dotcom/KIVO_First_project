import { useState } from "react";
import { fonts, type DesignDocument, type DesignNode } from "./model";
import {
  alignNodes,
  applyBrand,
  brandPalettes,
  campaignSizes,
  campaignVariant,
  preflight,
  type AlignAction,
  type BrandKit,
} from "./proTools";
import { saveProject } from "./storage";
const defaultKit: BrandKit = {
  ...brandPalettes[0],
  name: "My brand",
  font: "Arial",
  business: "",
  contact: "",
};
function loadKit(): BrandKit {
  try {
    const k = JSON.parse(
      localStorage.getItem("printflow-brand-kit-v1") || "null",
    );
    if (
      k &&
      [k.background, k.primary, k.text].every((v) =>
        /^#[a-f\d]{6}$/i.test(v),
      ) &&
      fonts.includes(k.font) &&
      [k.name, k.business, k.contact].every(
        (v) => typeof v === "string" && v.length <= 180,
      )
    )
      return k;
  } catch {
    /* Invalid brand preferences cannot replace a design. */
  }
  return defaultKit;
}
export function PromotionTools({
  doc,
  page,
  ids,
  onChange,
  notify,
}: {
  doc: DesignDocument;
  page: number;
  ids: string[];
  onChange: (d: DesignDocument) => void;
  notify: (message: string) => void;
}) {
  const [kit, setKit] = useState<BrandKit>(loadKit),
    [saving, setSaving] = useState(false),
    [issue, setIssue] = useState(""),
    [sizes, setSizes] = useState([0, 1, 2]),
    [created, setCreated] = useState("");
  const align = (action: AlignAction) =>
    onChange({
      ...doc,
      pages: doc.pages.map((p, i) =>
        i === page
          ? {
              ...p,
              nodes: alignNodes(p.nodes, ids, action, doc.width, doc.height),
            }
          : p,
      ),
    });
  const warnings = preflight(doc, page);
  return (
    <div className="promotion-pro-tools">
      <details open>
        <summary>Precision layout</summary>
        <small>
          Check layers in the Layers panel. One layer aligns to the canvas;
          multiple layers align to their shared bounds. Locked layers stay
          fixed.
        </small>
        <div className="pro-button-grid">
          {(
            [
              ["left", "Left"],
              ["centerX", "Center X"],
              ["right", "Right"],
              ["top", "Top"],
              ["centerY", "Center Y"],
              ["bottom", "Bottom"],
              ["distributeX", "Space evenly X"],
              ["distributeY", "Space evenly Y"],
            ] as [AlignAction, string][]
          ).map(([action, label]) => (
            <button
              key={action}
              disabled={
                !ids.length ||
                (action.startsWith("distribute") && ids.length < 3)
              }
              onClick={() => align(action)}
            >
              {label}
            </button>
          ))}
        </div>
      </details>
      <details>
        <summary>Brand kit & instant colorways</summary>
        <div className="pro-swatches">
          {brandPalettes.map((p) => (
            <button
              key={p.name}
              title={p.name}
              aria-label={`Brand palette ${p.name}`}
              style={{
                background: p.background,
                color: p.primary,
                borderColor: p.primary,
              }}
              onClick={() => setKit((k) => ({ ...k, ...p }))}
            >
              ●
            </button>
          ))}
        </div>
        <label>
          Brand kit name
          <input
            value={kit.name}
            maxLength={100}
            onChange={(e) => setKit({ ...kit, name: e.target.value })}
          />
        </label>
        {(["background", "primary", "text"] as const).map((key) => (
          <label key={key}>
            Brand {key}
            <input
              aria-label={`Brand ${key} color`}
              type="color"
              value={kit[key]}
              onChange={(e) => setKit({ ...kit, [key]: e.target.value })}
            />
          </label>
        ))}
        <label>
          Brand font
          <select
            value={kit.font}
            onChange={(e) => setKit({ ...kit, font: e.target.value })}
          >
            {fonts.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Brand business
          <input
            value={kit.business}
            maxLength={180}
            onChange={(e) => setKit({ ...kit, business: e.target.value })}
          />
        </label>
        <label>
          Brand contact
          <input
            value={kit.contact}
            maxLength={180}
            onChange={(e) => setKit({ ...kit, contact: e.target.value })}
          />
        </label>
        <button
          onClick={() => {
            try {
              localStorage.setItem(
                "printflow-brand-kit-v1",
                JSON.stringify(kit),
              );
              notify("Brand kit saved on this device.");
            } catch {
              setIssue(
                "Brand kit could not be saved. Device storage may be full.",
              );
            }
          }}
        >
          Save brand kit
        </button>
        <button onClick={() => onChange(applyBrand(doc, kit))}>
          Apply brand to all pages
        </button>
        <small>
          Updates text, colors, business and contact layers. Photos and locked
          layers are preserved. Undo restores your previous design.
        </small>
      </details>
      <details>
        <summary>Campaign size pack</summary>
        <p>Create independent editable copies for your social channels.</p>
        {campaignSizes.map((s, i) => (
          <label key={s.name}>
            <input
              type="checkbox"
              checked={sizes.includes(i)}
              onChange={(e) =>
                setSizes((v) =>
                  e.target.checked ? [...v, i] : v.filter((at) => at !== i),
                )
              }
            />
            {s.name} · {s.width} × {s.height}
          </label>
        ))}
        <button
          disabled={saving || !sizes.length}
          onClick={() => {
            setSaving(true);
            setIssue("");
            setCreated("");
            void (async () => {
              let count = 0;
              try {
                for (const i of sizes) {
                  await saveProject(campaignVariant(doc, i));
                  count++;
                }
                setCreated(
                  `${count} editable campaign variants saved. Open Library → Saved designs to personalize each layout.`,
                );
              } catch (e) {
                setIssue(`${count} variants saved. ${String(e)}`);
              } finally {
                setSaving(false);
              }
            })();
          }}
        >
          {saving ? "Saving campaign…" : "Create campaign variants"}
        </button>
        <small>
          Elements keep their proportions. Review each crop and rearrange
          content for the new aspect ratio.
        </small>
        {created && <p role="status">{created}</p>}
      </details>
      <details>
        <summary>Design preflight · {warnings.length} checks</summary>
        <small>
          Review the selected page before publishing. Intentional edge crops can
          be kept.
        </small>
        {warnings.length ? (
          <ul>
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        ) : (
          <p>No missing images, small text or overflow detected.</p>
        )}
      </details>
      {issue && <p role="alert">{issue}</p>}
    </div>
  );
}
export function AdvancedNodeControls({
  node: n,
  onPatch,
}: {
  node: DesignNode;
  onPatch: (patch: Partial<DesignNode>) => void;
}) {
  return n.type === "image" ? (
    <details open>
      <summary>Photo studio</summary>
      <label>
        Image fit
        <select
          aria-label="Image fit"
          value={n.imageFit || "contain"}
          onChange={(e) =>
            onPatch({ imageFit: e.target.value as "contain" | "cover" })
          }
        >
          <option value="contain">Contain · show whole product</option>
          <option value="cover">Cover · crop to frame</option>
        </select>
      </label>
      <div className="property-row">
        <label>
          <input
            type="checkbox"
            checked={!!n.flipX}
            onChange={(e) => onPatch({ flipX: e.target.checked })}
          />{" "}
          Flip horizontally
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!n.flipY}
            onChange={(e) => onPatch({ flipY: e.target.checked })}
          />{" "}
          Flip vertically
        </label>
      </div>
      {(["brightness", "contrast", "saturation"] as const).map((key) => (
        <label key={key}>
          {key} · {Math.round((n[key] ?? 1) * 100)}%
          <input
            aria-label={`Image ${key}`}
            type="range"
            min="0"
            max="3"
            step=".05"
            value={n[key] ?? 1}
            onChange={(e) => onPatch({ [key]: +e.target.value })}
          />
        </label>
      ))}
      <button
        onClick={() =>
          onPatch({
            brightness: 1,
            contrast: 1,
            saturation: 1,
            flipX: false,
            flipY: false,
            imageFit: "contain",
          })
        }
      >
        Reset photo treatment
      </button>
      <small>
        Adjustments stay editable and are included in design exports. The
        original cutout PNG remains unchanged.
      </small>
    </details>
  ) : n.type === "text" ? (
    <details open>
      <summary>Advanced typography</summary>
      <label>
        Text alignment
        <select
          aria-label="Text alignment"
          value={n.textAlign || "left"}
          onChange={(e) =>
            onPatch({
              textAlign: e.target.value as "left" | "center" | "right",
            })
          }
        >
          {["left", "center", "right"].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <label>
        Line spacing
        <input
          aria-label="Text line spacing"
          type="range"
          min=".6"
          max="3"
          step=".05"
          value={n.lineHeight ?? 1.18}
          onChange={(e) => onPatch({ lineHeight: +e.target.value })}
        />
      </label>
      <label>
        Letter spacing
        <input
          aria-label="Text letter spacing"
          type="range"
          min="-5"
          max="30"
          step=".5"
          value={n.tracking ?? 0}
          onChange={(e) => onPatch({ tracking: +e.target.value })}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={!!n.underline}
          onChange={(e) => onPatch({ underline: e.target.checked })}
        />{" "}
        Underline
      </label>
      <small>
        Sinhala/Tamil letter spacing stays zero to preserve connected
        characters.
      </small>
    </details>
  ) : null;
}
