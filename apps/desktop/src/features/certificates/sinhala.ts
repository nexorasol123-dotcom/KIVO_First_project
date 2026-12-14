export const hasSinhala = (text: string) => /[\u0d80-\u0dff]/u.test(text);
export const sinhalaTracking = (text: string, tracking: number) =>
  hasSinhala(text) ? 0 : tracking;
export const sinhalaFonts = {
  sans: "Noto Sans Sinhala, Arial, sans-serif",
  serif: "Abhaya Libre, Noto Sans Sinhala, serif",
};
