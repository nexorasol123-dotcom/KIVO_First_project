export type StudioKind = "promotion" | "calendar";
export type Unit = "px" | "mm" | "cm" | "in";
export type Language = "en" | "si" | "ta";
export interface Holiday {
  date: string;
  name: string;
  type: "public" | "poya" | "event" | "birthday" | "reminder";
}
export interface DesignNode {
  id: string;
  name: string;
  type: "text" | "rect" | "ellipse" | "badge" | "image" | "month";
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  text?: string;
  fontSize: number;
  font: string;
  bold: boolean;
  src?: string;
  original?: string;
  month?: number;
  group?: string;
  locked: boolean;
  hidden: boolean;
  shadow: boolean;
  glow: boolean;
  radius: number;
  gradient?: string;
  dateSize?: number;
  dateColor?: string;
  gap?: number;
  imageFit?: "contain" | "cover";
  flipX?: boolean;
  flipY?: boolean;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  textAlign?: "left" | "center" | "right";
  lineHeight?: number;
  tracking?: number;
  underline?: boolean;
}
export interface PromotionFacts {
  product: string;
  description: string;
  original: string;
  sale: string;
  validity: string;
  business: string;
  contact: string;
  audience: string;
  category: string;
}
export interface DesignDocument {
  version: 1;
  id: string;
  kind: StudioKind;
  name: string;
  category: string;
  width: number;
  height: number;
  dpi: number;
  background: string;
  gradient: string;
  bleed: number;
  margin: number;
  binding: number;
  cropMarks: boolean;
  pages: { id: string; name: string; nodes: DesignNode[] }[];
  year: number;
  language: Language;
  monday: boolean;
  weekend: string;
  holidayColor: string;
  holidays: Holiday[];
  facts: PromotionFacts;
  captions: string;
  savedAt: string;
}
export const uid = () => crypto.randomUUID();
export const fonts = [
  "Arial",
  "Georgia",
  "Noto Sans Sinhala",
  "Abhaya Libre",
  "Great Vibes",
  "Noto Sans Tamil",
];
export const emptyFacts = (): PromotionFacts => ({
  product: "",
  description: "",
  original: "",
  sale: "",
  validity: "",
  business: "",
  contact: "",
  audience: "",
  category: "",
});
export function node(
  type: DesignNode["type"],
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  extra: Partial<DesignNode> = {},
): DesignNode {
  return {
    id: uid(),
    type,
    name,
    x,
    y,
    width,
    height,
    rotation: 0,
    fill: "#ffffff",
    stroke: "#ffffff",
    strokeWidth: 0,
    opacity: 1,
    fontSize: 32,
    font: "Arial",
    bold: false,
    locked: false,
    hidden: false,
    shadow: false,
    glow: false,
    radius: 0,
    ...extra,
  };
}
export function blank(kind: StudioKind): DesignDocument {
  return {
    version: 1,
    id: uid(),
    kind,
    name: "Untitled design",
    category: "Custom",
    width: kind === "calendar" ? (210 / 25.4) * 96 : 1080,
    height: kind === "calendar" ? (297 / 25.4) * 96 : 1080,
    dpi: 300,
    background: "#ffffff",
    gradient: "",
    bleed: 0,
    margin: 10,
    binding: 0,
    cropMarks: false,
    pages: [{ id: uid(), name: "Page 1", nodes: [] }],
    year: new Date().getFullYear() + 1,
    language: "en",
    monday: false,
    weekend: "#c4334d",
    holidayColor: "#9b4ab8",
    holidays: [],
    facts: emptyFacts(),
    captions: "",
    savedAt: new Date().toISOString(),
  };
}
export function discount(original: string, sale: string): number | null {
  const a = Number(original),
    b = Number(sale);
  return original.trim() &&
    sale.trim() &&
    Number.isFinite(a) &&
    Number.isFinite(b) &&
    a > 0 &&
    b >= 0 &&
    b <= a
    ? Math.round(((a - b) / a) * 100)
    : null;
}
export function toPixels(value: number, unit: Unit, dpi = 96) {
  return value * { px: 1, mm: dpi / 25.4, cm: dpi / 2.54, in: dpi }[unit];
}
export function resizeDocument(
  doc: DesignDocument,
  width: number,
  height: number,
  scale: boolean,
): DesignDocument {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 100 ||
    height < 100 ||
    width > 16000 ||
    height > 16000
  )
    throw new Error(
      "Canvas sides must be between 100 and 16,000 px (at 96 design pixels/inch).",
    );
  const sx = width / doc.width,
    sy = height / doc.height,
    s = Math.min(sx, sy);
  return {
    ...doc,
    width,
    height,
    pages: doc.pages.map((p) => ({
      ...p,
      nodes: p.nodes.map((n) =>
        scale
          ? {
              ...n,
              x: n.x * sx,
              y: n.y * sy,
              width: n.width * s,
              height: n.height * s,
              fontSize: n.fontSize * s,
            }
          : n,
      ),
    })),
  };
}
export function validDocument(value: unknown): value is DesignDocument {
  try {
    if (!value || typeof value !== "object") return false;
    const d = value as DesignDocument;
    const finite = (v: unknown, min: number, max: number) =>
      typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
    const text = (v: unknown, max = 1000) =>
      typeof v === "string" && v.length <= max;
    const color = (v: unknown) =>
      typeof v === "string" && /^#[a-f\d]{6}$/i.test(v);
    const image = (v: unknown) =>
      v === undefined ||
      v === "" ||
      (text(v, 32000000) &&
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(String(v)));
    return (
      d.version === 1 &&
      ["promotion", "calendar"].includes(d.kind) &&
      typeof d.id === "string" &&
      text(d.name, 100) &&
      text(d.category, 100) &&
      text(d.savedAt, 40) &&
      Number.isFinite(Date.parse(d.savedAt)) &&
      color(d.background) &&
      (!d.gradient || color(d.gradient)) &&
      finite(d.bleed, 0, 20) &&
      finite(d.margin, 0, 100) &&
      finite(d.binding, 0, 100) &&
      typeof d.cropMarks === "boolean" &&
      typeof d.monday === "boolean" &&
      color(d.weekend) &&
      color(d.holidayColor) &&
      text(d.captions, 30000) &&
      d.facts &&
      Object.keys(emptyFacts()).every((key) =>
        text(d.facts[key as keyof PromotionFacts], 1000),
      ) &&
      finite(d.width, 100, 16000) &&
      finite(d.height, 100, 16000) &&
      finite(d.dpi, 72, 600) &&
      finite(d.year, 1600, 9999) &&
      Number.isInteger(d.year) &&
      ["en", "si", "ta"].includes(d.language) &&
      Array.isArray(d.holidays) &&
      d.holidays.length <= 2000 &&
      d.holidays.every(
        (h) =>
          /^\d{4}-\d{2}-\d{2}$/.test(h.date) &&
          new Date(`${h.date}T00:00:00Z`).toISOString().slice(0, 10) ===
            h.date &&
          text(h.name, 160) &&
          ["public", "poya", "event", "birthday", "reminder"].includes(h.type),
      ) &&
      Array.isArray(d.pages) &&
      d.pages.length > 0 &&
      d.pages.length <= 24 &&
      d.pages.every(
        (p) =>
          text(p.id, 100) &&
          text(p.name, 100) &&
          Array.isArray(p.nodes) &&
          p.nodes.length <= 500 &&
          new Set(p.nodes.map((n) => n.id)).size === p.nodes.length &&
          p.nodes.every(
            (n) =>
              typeof n.id === "string" &&
              /^[\w-]+$/.test(n.id) &&
              ["text", "rect", "ellipse", "badge", "image", "month"].includes(
                n.type,
              ) &&
              finite(n.x, -50000, 50000) &&
              finite(n.y, -50000, 50000) &&
              finite(n.width, 1, 50000) &&
              finite(n.height, 1, 50000) &&
              finite(n.fontSize, 1, 2000) &&
              text(n.name, 100) &&
              (!n.text || text(n.text, 5000)) &&
              fonts.includes(n.font) &&
              color(n.fill) &&
              color(n.stroke) &&
              (!n.gradient || color(n.gradient)) &&
              (!n.dateColor || color(n.dateColor)) &&
              finite(n.strokeWidth, 0, 100) &&
              finite(n.rotation, -180, 180) &&
              finite(n.radius, 0, 50000) &&
              [n.bold, n.locked, n.hidden, n.shadow, n.glow].every(
                (v) => typeof v === "boolean",
              ) &&
              (n.type !== "month" ||
                (Number.isInteger(n.month) && finite(n.month, 0, 11))) &&
              (n.dateSize === undefined || finite(n.dateSize, 1, 1000)) &&
              (n.gap === undefined || finite(n.gap, 0, 100)) &&
              image(n.original) &&
              (n.imageFit === undefined ||
                ["contain", "cover"].includes(n.imageFit)) &&
              [n.flipX, n.flipY, n.underline].every(
                (v) => v === undefined || typeof v === "boolean",
              ) &&
              [n.brightness, n.contrast, n.saturation].every(
                (v) => v === undefined || finite(v, 0, 3),
              ) &&
              (n.textAlign === undefined ||
                ["left", "center", "right"].includes(n.textAlign)) &&
              (n.lineHeight === undefined || finite(n.lineHeight, 0.6, 3)) &&
              (n.tracking === undefined || finite(n.tracking, -5, 30)) &&
              finite(n.opacity, 0, 1) &&
              image(n.src),
          ),
      )
    );
  } catch {
    return false;
  }
}
