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
] as const;
export type ElementId = (typeof elementIds)[number];
export interface ElementLayout {
  x?: number;
  y?: number;
  fontSize?: number;
  scale?: number;
}
export type CertificateLayout = Partial<Record<ElementId, ElementLayout>>;
export const imageElements: readonly ElementId[] = [
  "logo",
  "signature",
  "signature2",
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
};
export function validLayout(value: unknown): value is CertificateLayout {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([id, style]) =>
      elementIds.includes(id as ElementId) &&
      !!style &&
      typeof style === "object" &&
      !Array.isArray(style) &&
      Object.entries(style).every(
        ([key, n]) =>
          typeof n === "number" &&
          Number.isFinite(n) &&
          (["x", "y"].includes(key)
            ? Math.abs(n) <= 2400
            : key === "fontSize"
              ? n >= 6 && n <= 180
              : key === "scale"
                ? n >= 0.2 && n <= 3
                : false),
      ),
  );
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
