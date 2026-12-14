export const elementIds = [
  "logo",
  "organization",
  "heading",
  "title",
  "presentation",
  "recipient",
  "message",
  "course",
  "date",
  "dateLabel",
  "signatory",
  "role",
  "signatory2",
  "role2",
  "footer",
  "serial",
  "signature",
  "signature2",
  "topPanel",
  "bottomPanel",
  "ribbon",
  "seal",
  "frame",
  "ornamentLeft",
  "ornamentRight",
  "divider",
  "headingDivider",
  "recipientLine",
  "leftSignatureLine",
  "rightSignatureLine",
  "cornerTopLeft",
  "cornerTopRight",
  "cornerBottomLeft",
  "cornerBottomRight",
] as const;
export type ElementId = (typeof elementIds)[number];
export interface ElementLayout {
  x?: number;
  y?: number;
  fontSize?: number;
  scale?: number;
  rotation?: number;
  hidden?: boolean;
  color?: string;
}
export type CertificateLayout = Partial<Record<ElementId, ElementLayout>>;
export const imageElements: readonly ElementId[] = [
  "logo",
  "signature",
  "signature2",
];
export const designElements: readonly ElementId[] = [
  "topPanel",
  "bottomPanel",
  "ribbon",
  "seal",
  "frame",
  "ornamentLeft",
  "ornamentRight",
  "divider",
  "headingDivider",
  "recipientLine",
  "leftSignatureLine",
  "rightSignatureLine",
  "cornerTopLeft",
  "cornerTopRight",
  "cornerBottomLeft",
  "cornerBottomRight",
];
export const scalableElements: readonly ElementId[] = [
  ...imageElements,
  ...designElements,
];
export const elementLabels: Record<ElementId, [string, string]> = {
  logo: ["Logo", "ලාංඡනය"],
  organization: ["Institution", "ආයතනය"],
  heading: ["Heading", "ප්‍රධාන ශීර්ෂය"],
  title: ["Subtitle", "උපශීර්ෂය"],
  presentation: ["Presentation line", "පිරිනැමීමේ පෙළ"],
  recipient: ["Recipient name", "සහතිකලාභියාගේ නම"],
  message: ["Message", "විස්තරාත්මක පෙළ"],
  course: ["Course / achievement", "පාඨමාලාව / ජයග්‍රහණය"],
  date: ["Date", "දිනය"],
  dateLabel: ["Date caption", "දින ලේබලය"],
  signatory: ["Signatory name", "අත්සන්කරුගේ නම"],
  role: ["Signatory role", "අත්සන්කරුගේ තනතුර"],
  signatory2: ["Second signatory", "දෙවන අත්සන්කරු"],
  role2: ["Second signatory role", "දෙවන අත්සන්කරුගේ තනතුර"],
  footer: ["Footer", "පහළ සටහන"],
  serial: ["Certificate number", "සහතික අංකය"],
  signature: ["Signature image", "අත්සනේ රූපය"],
  signature2: ["Second signature image", "දෙවන අත්සනේ රූපය"],
  topPanel: ["Top decoration", "ඉහළ සැරසිල්ල"],
  bottomPanel: ["Bottom decoration", "පහළ සැරසිල්ල"],
  ribbon: ["Ribbon", "රිබන් පටිය"],
  seal: ["Award seal", "ඇගයීම් මුද්‍රාව"],
  frame: ["Frame / border", "රාමුව / මායිම"],
  ornamentLeft: ["Left ornament", "වම් සැරසිල්ල"],
  ornamentRight: ["Right ornament", "දකුණු සැරසිල්ල"],
  divider: ["Divider line", "වෙන් කරන රේඛාව"],
  cornerTopLeft: ["Top-left corner", "ඉහළ වම් කෙළවර"],
  cornerTopRight: ["Top-right corner", "ඉහළ දකුණු කෙළවර"],
  cornerBottomLeft: ["Bottom-left corner", "පහළ වම් කෙළවර"],
  cornerBottomRight: ["Bottom-right corner", "පහළ දකුණු කෙළවර"],
  headingDivider: ["Heading divider", "ශීර්ෂයට යටින් රේඛාව"],
  recipientLine: ["Recipient underline", "නමට යටින් රේඛාව"],
  leftSignatureLine: ["Left signature line", "වම් අත්සන් රේඛාව"],
  rightSignatureLine: ["Right signature line", "දකුණු අත්සන් රේඛාව"],
};
export function validLayout(value: unknown): value is CertificateLayout {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([id, style]) =>
      elementIds.includes(id as ElementId) &&
      !!style &&
      typeof style === "object" &&
      !Array.isArray(style) &&
      Object.entries(style).every(([key, n]) =>
        key === "color"
          ? typeof n === "string" && /^#[\da-f]{6}$/i.test(n)
          : key === "hidden"
            ? typeof n === "boolean"
            : typeof n === "number" &&
              Number.isFinite(n) &&
              (["x", "y"].includes(key)
                ? Math.abs(n) <= 2400
                : key === "fontSize"
                  ? n >= 6 && n <= 180
                  : key === "scale"
                    ? n >= 0.2 && n <= 3
                    : key === "rotation"
                      ? n >= -180 && n <= 180
                      : false),
      ),
  );
}
export function constrainDesignDelta(
  dx: number,
  dy: number,
  bounds: Bounds,
  width: number,
  height: number,
) {
  const visible = 24;
  return {
    x: Math.max(
      -bounds.x - bounds.width + visible,
      Math.min(width - bounds.x - visible, dx),
    ),
    y: Math.max(
      -bounds.y - bounds.height + visible,
      Math.min(height - bounds.y - visible, dy),
    ),
  };
}
export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}
export function constrainDelta(
  dx: number,
  dy: number,
  bounds: Bounds,
  width: number,
  height: number,
) {
  const axis = (delta: number, start: number, size: number, limit: number) =>
    size > limit ? 0 : Math.max(-start, Math.min(limit - start - size, delta));
  return {
    x: axis(dx, bounds.x, bounds.width, width),
    y: axis(dy, bounds.y, bounds.height, height),
  };
}
export function pointRatio(portrait: boolean) {
  return portrait ? ((210 / 25.4) * 72) / 848 : ((297 / 25.4) * 72) / 1200;
}
