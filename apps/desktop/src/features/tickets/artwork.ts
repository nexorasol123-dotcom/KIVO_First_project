import { hasSinhala, sinhalaFonts } from "../certificates/sinhala";
import type { SerialPlacement } from "../../print-sheet";
import type { TicketDraft } from "./model";
import { ticketTemplates } from "./templates";

function textFont(value: string, size: number, weight: number, font: string, draft?: TicketDraft) {
  if (hasSinhala(value)) {
    return `400 ${size}px ${draft?.font === "abhaya" ? sinhalaFonts.serif : sinhalaFonts.sans}`;
  }
  return `${weight} ${size}px ${font}`;
}

function text(context: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, maxWidth: number, weight = 500, font = '"Segoe UI", Arial, sans-serif', draft?: TicketDraft) {
  if (!value.trim()) return;
  context.font = textFont(value, size, weight, font, draft);
  context.fillText(value, x, y, maxWidth);
}

function titleLines(context: CanvasRenderingContext2D, title: string, width: number) {
  const words = title.trim().split(/\s+/);
  if (context.measureText(title).width <= width || words.length < 2) return [title];
  let split = 1;
  while (split < words.length - 1 && context.measureText(words.slice(0, split + 1).join(" ")).width <= width) split++;
  return [words.slice(0, split).join(" "), words.slice(split).join(" ")];
}

export function ticketNumberPositions(width: number, height: number, stub: boolean, longest: number) {
  const unit = Math.min(width / 600, height / 250);
  const mainWidth = stub ? width * 0.76 : width;
  const mainAvailable = mainWidth * 0.46 - 24 * unit;
  const stubAvailable = width - mainWidth - 32 * unit;
  const mainSize = Math.min(18 * unit, mainAvailable / (0.6 * longest));
  const stubSize = Math.min(18 * unit, stubAvailable / (0.6 * longest));
  return {
    main: { x: mainWidth - 24 * unit - longest * 0.6 * mainSize, baseline: height - 23 * unit, fontSize: mainSize },
    stub: { x: mainWidth + 16 * unit, baseline: height - 23 * unit, fontSize: stubSize },
  };
}

// Canvas coordinates are physical PDF points. The backing canvas supplies the output DPI.
export function paintTicket(context: CanvasRenderingContext2D, width: number, height: number, draft: TicketDraft) {
  const template = ticketTemplates.find(({ id }) => id === draft.templateId) ?? ticketTemplates[0];
  const unit = Math.min(width / 600, height / 250);
  const body = draft.stub ? width * 0.76 : width;
  const inset = 24 * unit;
  const contentWidth = body - 2 * inset;
  const { background, ink, accent } = draft;
  const centered = template.layout === "centered";
  const copyX = centered ? body / 2 : inset;
  const bodyText = (value: string, y: number, size: number, weight = 500) =>
    text(context, value, copyX, y, size * unit, contentWidth, weight, undefined, draft);

  context.letterSpacing = "0px";
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  context.save();
  context.beginPath();
  context.rect(0, 0, body, height);
  context.clip();
  context.strokeStyle = `${accent}33`;
  context.fillStyle = `${accent}24`;
  context.lineWidth = Math.max(0.3, unit * 1.3);
  if (template.motif === "frame") {
    context.strokeRect(9 * unit, 9 * unit, body - 18 * unit, height - 18 * unit);
    context.strokeRect(13 * unit, 13 * unit, body - 26 * unit, height - 26 * unit);
  } else if (template.motif === "rings" || template.motif === "sun") {
    const centerY = template.motif === "sun" ? height * 0.58 : height * 0.17;
    for (let index = 0; index < 7; index++) {
      context.beginPath();
      context.arc(body * 0.89, centerY, height * 0.16 + index * height * 0.055, 0, 2 * Math.PI);
      context.stroke();
    }
    if (template.motif === "sun") {
      context.beginPath();
      context.arc(body * 0.89, centerY, height * 0.155, 0, 2 * Math.PI);
      context.fill();
    }
  } else if (template.motif === "rays" || template.motif === "waves" || template.motif === "dots" || template.motif === "diamonds") {
    for (let index = 0; index < 8; index++) {
      const x = body * 0.65 + index * body * 0.055;
      const y = height * 0.12 + index * height * 0.10;
      context.beginPath();
      if (template.motif === "rays") {
        context.moveTo(body * 0.88, height * 0.44);
        context.lineTo(x, index % 2 ? 0 : height);
      } else if (template.motif === "waves") {
        context.moveTo(body * 0.58, y);
        context.bezierCurveTo(body * 0.76, y - height * 0.20, body * 0.84, y + height * 0.22, body, y);
      } else if (template.motif === "diamonds") {
        context.moveTo(x, y - 19 * unit);
        context.lineTo(x + 17 * unit, y);
        context.lineTo(x, y + 19 * unit);
        context.lineTo(x - 17 * unit, y);
        context.closePath();
      } else {
        const r = (3 + index % 3 * 4) * unit;
        context.arc(x, y, r, 0, Math.PI * 2);
        context.fill();
      }
      context.stroke();
    }
  } else {
    context.beginPath();
    for (let index = 0; index < 10; index++) {
      const x = body * 0.69 + index * body * 0.041;
      context.moveTo(x, 0);
      context.lineTo(template.motif === "lines" ? x - height * 0.28 : x, height);
      if (template.motif === "grid") {
        context.moveTo(body * 0.69, index * height / 9);
        context.lineTo(body, index * height / 9);
      }
    }
    context.stroke();
  }
  context.restore();

  if (template.layout === "split") {
    context.fillStyle = accent;
    context.fillRect(0, 0, 6 * unit, height);
  }

  context.textAlign = centered ? "center" : "left";
  context.fillStyle = accent;
  bodyText(draft.organizer, height * 0.17, 15, 700);
  context.fillStyle = ink;
  const titleSize = 47 * unit;
  const titleFont = template.motif === "frame" ? 'Georgia, "Times New Roman", serif' : '"Segoe UI", Arial, sans-serif';
  context.font = textFont(draft.title, titleSize, 700, titleFont, draft);
  const lines = titleLines(context, draft.title, contentWidth);
  lines.forEach((line, index) => text(context, line, copyX, height * 0.42 + (index - (lines.length - 1) / 2) * titleSize * 1.02, titleSize, contentWidth, 700, titleFont, draft));
  bodyText(draft.schedule, height * 0.65, 17, 650);
  bodyText(draft.venue, height * 0.75, 15);
  context.textAlign = "left";
  context.strokeStyle = `${accent}85`;
  context.lineWidth = Math.max(0.35, unit);
  context.beginPath();
  context.moveTo(inset, height * 0.82);
  context.lineTo(body - inset, height * 0.82);
  context.stroke();
  context.fillStyle = ink;
  text(context, [draft.admission, draft.note].filter((part) => part.trim()).join(" · "), inset, height - 23 * unit, 13 * unit, body * 0.49 - inset, 650, undefined, draft);

  if (!draft.stub) return;
  const stubWidth = width - body;
  const stubInset = 16 * unit;
  context.fillStyle = `${accent}24`;
  context.fillRect(body, 0, stubWidth, height);
  context.save();
  context.strokeStyle = accent;
  context.setLineDash([3 * unit, 4 * unit]);
  context.beginPath();
  context.moveTo(body, 0);
  context.lineTo(body, height);
  context.stroke();
  context.restore();
  context.fillStyle = accent;
  text(context, draft.language === "si" ? "ප්‍රවේශ පත් කොටස" : "TICKET STUB", body + stubInset, height * 0.18, 11 * unit, stubWidth - 2 * stubInset, 700, undefined, draft);
  context.fillStyle = ink;
  text(context, draft.admission, body + stubInset, height * 0.42, 22 * unit, stubWidth - 2 * stubInset, 700, undefined, draft);
  text(context, draft.schedule, body + stubInset, height * 0.57, 13 * unit, stubWidth - 2 * stubInset, 500, undefined, draft);
}

// The same shaped prefix is painted in the preview and PDF artwork. The changing digits remain vector text.
export function paintSerialPrefix(context: CanvasRenderingContext2D, position: SerialPlacement, draft: TicketDraft) {
  if (!hasSinhala(draft.prefix)) return position;
  const maxWidth = draft.prefix.length * 0.6 * position.fontSize;
  context.fillStyle = draft.accent;
  text(context, draft.prefix, position.x, position.baseline, position.fontSize, maxWidth, 400, undefined, draft);
  const width = Math.min(maxWidth, context.measureText(draft.prefix).width);
  return { ...position, x: position.x + width };
}

export function paintTicketSerial(context: CanvasRenderingContext2D, serial: string, width: number, height: number, draft: TicketDraft, longest: number) {
  const { main, stub } = ticketNumberPositions(width, height, draft.stub, longest);
  context.fillStyle = draft.accent;
  const value = hasSinhala(draft.prefix) ? serial.slice(draft.prefix.length) : serial;
  for (const position of draft.stub ? [main, stub] : [main]) {
    const digits = paintSerialPrefix(context, position, draft);
    text(context, value, digits.x, digits.baseline, digits.fontSize, 0.6 * longest * digits.fontSize, 700, '"Courier New", monospace');
  }
}
