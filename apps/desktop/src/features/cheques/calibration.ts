import type { ChequeLayout } from "./model";
export const rulerLength = (layout: ChequeLayout) =>
  Math.min(100, layout.width - 12);
export function correctPrinterAlignment(
  layout: ChequeLayout,
  right: number,
  down: number,
  measured: number,
): ChequeLayout {
  if (
    ![right, down, measured].every(Number.isFinite) ||
    Math.abs(right) > 20 ||
    Math.abs(down) > 20
  )
    throw Error("Enter measured drift between -20 and 20 mm.");
  if (Math.abs(measured - rulerLength(layout)) > 0.5)
    throw Error(
      "The test ruler is scaled. Set Actual size / 100%, disable Fit to page and print another test before adjusting alignment.",
    );
  // Measurements are in physical paper axes. Reverse their sign for a 180° feed.
  const direction = layout.rotate ? 1 : -1;
  const offsetX = Math.round((layout.offsetX + direction * right) * 100) / 100;
  const offsetY = Math.round((layout.offsetY + direction * down) * 100) / 100;
  if (Math.abs(offsetX) > 30 || Math.abs(offsetY) > 30)
    throw Error(
      "Correction exceeds the 30 mm range. Check paper size and tray/feed placement first.",
    );
  return { ...layout, offsetX, offsetY };
}
