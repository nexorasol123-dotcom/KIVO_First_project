import { formatSerial, maxSerials, pageSizes, pointsPerMillimeter, sheetLayout, type NumberingOrder } from "../../print-sheet";
import { hasSinhala } from "../certificates/sinhala";
import { ticketTemplates, type TicketFont, type TicketLanguage, type TicketTemplate } from "./templates";

export type TicketDraft = {
  templateId: string;
  language: TicketLanguage;
  font: TicketFont;
  title: string; organizer: string; schedule: string; venue: string; admission: string; note: string;
  background: string; ink: string; accent: string; stub: boolean; cutGuides: boolean;
  paper: keyof typeof pageSizes; landscape: boolean; width: string; height: string;
  columns: string; rows: string; margin: string; gap: string;
  count: string; start: string; increment: string; digits: string; prefix: string; order: NumberingOrder;
};

export function createTicketDraft(template: TicketTemplate): TicketDraft {
  const { id, title, organizer, schedule, venue, admission, background, ink, accent } = template;
  return {
    templateId: id, language: template.language ?? "en", font: template.font ?? "sinhala",
    title, organizer, schedule, venue, admission, background, ink, accent,
    note: "", stub: true, cutGuides: true, paper: "A4", landscape: true,
    width: "136", height: "60", columns: "2", rows: "3", margin: "7", gap: "3",
    count: "30", start: "1", increment: "1", digits: "4", prefix: template.language === "si" ? "අංක " : "No. ", order: "sheet",
  };
}

const draftKey = "printflow.ticket-studio.draft.v1";
const colorPattern = /^#[0-9a-f]{6}$/i;

export function readTicketDraft(): TicketDraft | null {
  try {
    const data = JSON.parse(localStorage.getItem(draftKey) ?? "null");
    const template = ticketTemplates.find(({ id }) => id === data?.templateId);
    if (!template) return null;
    const defaults = createTicketDraft(template);
    data.language ??= defaults.language;
    data.font ??= defaults.font;
    for (const key of Object.keys(defaults) as (keyof TicketDraft)[]) {
      if (typeof data[key] !== typeof defaults[key]) return null;
      if (typeof data[key] === "string" && data[key].length > 180) return null;
    }
    if (!Object.hasOwn(pageSizes, data.paper) || !["sheet", "cut-stack"].includes(data.order)) return null;
    if (!["en", "si"].includes(data.language) || !["sinhala", "abhaya"].includes(data.font)) return null;
    if (![data.accent, data.background, data.ink].every((color) => colorPattern.test(color))) return null;
    return { ...defaults, ...data };
  } catch {
    return null;
  }
}

export function saveTicketDraft(draft: TicketDraft) {
  localStorage.setItem(draftKey, JSON.stringify(draft));
}

export const ticketUsesSinhala = (draft: TicketDraft) => draft.language === "si" ||
  [draft.title, draft.organizer, draft.schedule, draft.venue, draft.admission, draft.note, draft.prefix].some(hasSinhala);

export function ticketSearchText(value: string) {
  return value.normalize("NFC").replace(/[\u200c\u200d]/gu, "").toLowerCase();
}

const readNumber = (value: string) => value.trim() ? Number(value) : NaN;
const integerIn = (value: number, min: number, max: number) => Number.isSafeInteger(value) && value >= min && value <= max;

export function ticketRun(draft: TicketDraft) {
  const [short, long] = pageSizes[draft.paper];
  const [sheetWidth, sheetHeight] = draft.landscape ? [long, short] : [short, long];
  const width = readNumber(draft.width);
  const height = readNumber(draft.height);
  const [count, start, increment, digits] = [draft.count, draft.start, draft.increment, draft.digits].map(readNumber);
  const last = start + (count - 1) * increment;
  const invalidPrefixCharacter = hasSinhala(draft.prefix)
    ? /[^\x20-\x7e\u0d80-\u0dff\u200c\u200d]/u
    : /[^\x20-\x7e]/u;
  const validSeries = integerIn(count, 1, maxSerials) && integerIn(start, 0, Number.MAX_SAFE_INTEGER) &&
    integerIn(increment, 1, Number.MAX_SAFE_INTEGER) && integerIn(digits, 1, 16) && Number.isSafeInteger(last) &&
    draft.prefix.length <= 18 && !invalidPrefixCharacter.test(draft.prefix);
  const serials = validSeries ? Array.from({ length: count }, (_, index) => formatSerial(start + index * increment, digits, draft.prefix, "")) : [];
  const validSize = width >= 35 && width <= 297 && height >= 23 && height <= 297;
  const toPoints = (mm: number) => mm * pointsPerMillimeter;
  const sheet = validSize ? sheetLayout({
    width: toPoints(sheetWidth), height: toPoints(sheetHeight),
    itemWidth: toPoints(width), itemHeight: toPoints(height),
    rows: readNumber(draft.rows), columns: readNumber(draft.columns),
    margin: toPoints(readNumber(draft.margin)), gap: toPoints(readNumber(draft.gap)),
  }) : null;
  const error = !draft.title.trim() ? "Enter an event title."
    : !validSize ? "Use a ticket width of 35–297 mm and height of 23–297 mm."
    : !sheet ? "The tickets do not fit on this sheet. Adjust the grid, margin, gap or dimensions."
    : !validSeries ? `Use a quantity of 1–${maxSerials}, a valid number range and a Sinhala or English prefix of up to 18 characters.` : "";
  return { sheet, serials, error, width, height, validSize };
}
