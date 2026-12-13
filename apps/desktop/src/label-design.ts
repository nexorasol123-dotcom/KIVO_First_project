import { fitArtwork, pointsPerMillimeter } from "./print-sheet";

export type LabelDesign = {
  title: string;
  details: string;
  fontSize: number;
  alignment: "left" | "center" | "right";
  position: "top" | "middle" | "bottom";
  textColor: string;
  background: string;
  artwork?: HTMLCanvasElement;
  artworkScale: number;
};

function wrapText(text: string, maxWidth: number, context: CanvasRenderingContext2D) {
  if (!text.trim()) return [];
  return text.trim().split(/\r?\n/).flatMap((paragraph) => {
    if (!paragraph.trim()) return [""];
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const combined = line ? `${line} ${word}` : word;
      if (line && context.measureText(combined).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = combined;
      }
    }
    return [...lines, line];
  });
}

export function renderLabel(width: number, height: number, design: LabelDesign) {
  const canvas = document.createElement("canvas");
  const pixelsPerPoint = 300 / 72;
  canvas.width = Math.max(1, Math.round(width * pixelsPerPoint));
  canvas.height = Math.max(1, Math.round(height * pixelsPerPoint));
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  context.fillStyle = design.background;
  context.fillRect(0, 0, width, height);

  if (design.artwork) {
    const fitted = fitArtwork(width, height, design.artwork.width, design.artwork.height, design.artworkScale);
    context.drawImage(design.artwork, fitted.x, fitted.y, fitted.width, fitted.height);
  }

  const padding = 2 * pointsPerMillimeter;
  const textWidth = width - 2 * padding;
  const bodySize = Math.max(6, design.fontSize * 0.75);
  const titleFont = `600 ${design.fontSize}px "Segoe UI", Arial, sans-serif`;
  const bodyFont = `${bodySize}px "Segoe UI", Arial, sans-serif`;
  context.font = titleFont;
  const titleLines = wrapText(design.title, textWidth, context);
  const titleTooWide = titleLines.some((line) => context.measureText(line).width > textWidth);
  context.font = bodyFont;
  const bodyLines = wrapText(design.details, textWidth, context);
  const bodyTooWide = bodyLines.some((line) => context.measureText(line).width > textWidth);
  const titleLineHeight = design.fontSize * 1.25;
  const bodyLineHeight = bodySize * 1.25;
  const blockHeight = titleLines.length * titleLineHeight + bodyLines.length * bodyLineHeight;
  const x = design.alignment === "left" ? padding : design.alignment === "right" ? width - padding : width / 2;
  let y = design.position === "top" ? padding : design.position === "bottom" ? height - padding - blockHeight : (height - blockHeight) / 2;

  context.fillStyle = design.textColor;
  context.textAlign = design.alignment;
  context.textBaseline = "middle";
  context.font = titleFont;
  for (const line of titleLines) {
    context.fillText(line, x, y + titleLineHeight / 2);
    y += titleLineHeight;
  }
  context.font = bodyFont;
  for (const line of bodyLines) {
    context.fillText(line, x, y + bodyLineHeight / 2);
    y += bodyLineHeight;
  }
  const textOverflows = titleTooWide || bodyTooWide || (blockHeight > 0 && blockHeight + 2 * padding > height);
  return { canvas, textOverflows };
}
