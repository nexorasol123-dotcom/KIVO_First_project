import type { DesignDocument, DesignNode } from "./model";

export const photoLooks = [
  { name: "Original", brightness: 1, contrast: 1, saturation: 1 },
  { name: "Vibrant glow", brightness: 1.08, contrast: 1.12, saturation: 1.2 },
  { name: "Studio clean", brightness: 1.15, contrast: 1.06, saturation: 0.94 },
  { name: "Dramatic", brightness: 0.88, contrast: 1.35, saturation: 1.12 },
  { name: "Soft beauty", brightness: 1.12, contrast: 0.9, saturation: 0.87 },
];
const palettes = [
  {
    name: "Cinematic amber",
    bg: "#20130e",
    shade: "#71401e",
    accent: "#ff850a",
    ink: "#fff4df",
  },
  {
    name: "Clean orange",
    bg: "#ffffff",
    shade: "#e9edf0",
    accent: "#f87814",
    ink: "#17202a",
  },
  {
    name: "Electric navy",
    bg: "#07365b",
    shade: "#0a1c38",
    accent: "#ffce34",
    ink: "#ffffff",
  },
  {
    name: "Soft blush",
    bg: "#fff1ee",
    shade: "#f1b2bc",
    accent: "#cf5471",
    ink: "#542633",
  },
];
export function PromotionLooks({
  doc,
  page,
  onChange,
}: {
  doc: DesignDocument;
  page: number;
  onChange: (d: DesignDocument) => void;
}) {
  function photos(values: Partial<DesignNode>) {
    onChange({
      ...doc,
      pages: doc.pages.map((p, i) =>
        i === page
          ? {
              ...p,
              nodes: p.nodes.map((n) =>
                n.type === "image" && !n.locked ? { ...n, ...values } : n,
              ),
            }
          : p,
      ),
    });
  }
  return (
    <details open className="promotion-looks">
      <summary>Art direction · colour & lighting</summary>
      <div className="promotion-feature-heading">
        <span>CAMPAIGN LOOKS</span>
        <strong>Set the mood in one click.</strong>
        <small>
          Inspired by cinematic sales, clean retail and soft beauty posters.
        </small>
      </div>
      <div className="campaign-look-grid">
        {palettes.map((p) => (
          <button
            key={p.name}
            onClick={() =>
              onChange({
                ...doc,
                background: p.bg,
                gradient: p.shade,
                pages: doc.pages.map((pg, i) =>
                  i === page
                    ? {
                        ...pg,
                        nodes: pg.nodes.map((n) =>
                          n.locked || n.type === "image" || n.type === "month"
                            ? n
                            : {
                                ...n,
                                fill: n.type === "text" ? p.ink : p.accent,
                                gradient: undefined,
                              },
                        ),
                      }
                    : pg,
                ),
              })
            }
          >
            <span
              style={{
                background: `linear-gradient(130deg,${p.bg},${p.shade} 60%,${p.accent})`,
              }}
            />
            {p.name}
          </button>
        ))}
      </div>
      <small>
        Colourways change the canvas and unlocked text/shapes on this page. Use
        Undo to compare. Fine-tune individual layer colours in Properties.
      </small>
      <strong>Photo lighting · this page</strong>
      <div className="pro-button-grid">
        {photoLooks.map(({ name, ...values }) => (
          <button key={name} onClick={() => photos(values)}>
            {name}
          </button>
        ))}
      </div>
      <small>
        Lighting applies to unlocked photo layers. Select a photo for precise
        brightness, contrast and saturation sliders. All treatments remain
        editable and export with the poster.
      </small>
    </details>
  );
}
