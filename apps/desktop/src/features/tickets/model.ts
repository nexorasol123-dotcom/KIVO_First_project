import { formatSerial, maxSerials, pageSizes, pointsPerMillimeter, sheetLayout, type NumberingOrder } from "../../print-sheet";

export const ticketTemplates = [
  { id: "after-dark", name: "After Dark", category: "Music", title: "After Dark Live", organizer: "Midnight Sessions", schedule: "Saturday · 7:30 PM", venue: "The Warehouse", admission: "General entry", background: "#18122b", ink: "#fbf1ff", accent: "#d49cfa", motif: "rings" },
  { id: "golden-draw", name: "Golden Draw", category: "Raffle", title: "Grand Raffle", organizer: "Community Fundraiser", schedule: "Sunday · 5:00 PM", venue: "Town Hall", admission: "Draw entry", background: "#fbf2d9", ink: "#3c2117", accent: "#914326", motif: "frame" },
  { id: "the-summit", name: "The Summit", category: "Conference", title: "Creative Summit", organizer: "The Creators Collective", schedule: "Friday · 9:00 AM", venue: "Convention Centre", admission: "Delegate pass", background: "#122e54", ink: "#f3f8ff", accent: "#7ce7fb", motif: "grid" },
  { id: "match-day", name: "Match Day", category: "Sports", title: "City League Finals", organizer: "City Sports Club", schedule: "Saturday · 3:00 PM", venue: "Central Grounds", admission: "Stand entry", background: "#0d3d34", ink: "#ecfff5", accent: "#bff184", motif: "lines" },
  { id: "the-opening", name: "The Opening", category: "Community", title: "Opening Night", organizer: "The Gallery", schedule: "Thursday · 6:00 PM", venue: "Studio Hall", admission: "Admit one", background: "#f7e6e1", ink: "#43232d", accent: "#973d55", motif: "frame" },
  { id: "sunset-pass", name: "Sunset Pass", category: "Festival", title: "Sunset Festival", organizer: "Outdoor Weekender", schedule: "Sunday · 4:00 PM", venue: "Lakeside Park", admission: "Day pass", background: "#f9ddb4", ink: "#572618", accent: "#a24621", motif: "sun" },
] as const;

export type TicketTemplate = (typeof ticketTemplates)[number];
export type TicketDraft = {
  templateId: TicketTemplate["id"];
  title: string; organizer: string; schedule: string; venue: string; admission: string; note: string;
  background: string; ink: string; accent: string; stub: boolean; cutGuides: boolean;
  paper: keyof typeof pageSizes; landscape: boolean; width: string; height: string;
  columns: string; rows: string; margin: string; gap: string;
  count: string; start: string; increment: string; digits: string; prefix: string; order: NumberingOrder;
};

export function createTicketDraft(template: TicketTemplate): TicketDraft {
  const { id, title, organizer, schedule, venue, admission, background, ink, accent } = template;
  return {
    templateId: id, title, organizer, schedule, venue, admission, background, ink, accent,
    note: "", stub: true, cutGuides: true, paper: "A4", landscape: true,
    width: "136", height: "60", columns: "2", rows: "3", margin: "7", gap: "3",
    count: "30", start: "1", increment: "1", digits: "4", prefix: "No. ", order: "sheet",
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
    for (const key of Object.keys(defaults) as (keyof TicketDraft)[]) {
      if (typeof data[key] !== typeof defaults[key]) return null;
      if (typeof data[key] === "string" && data[key].length > 180) return null;
    }
    if (!Object.hasOwn(pageSizes, data.paper) || !["sheet", "cut-stack"].includes(data.order)) return null;
    if (![data.accent, data.background, data.ink].every((color) => colorPattern.test(color))) return null;
    return { ...defaults, ...data };
  } catch {
    return null;
  }
}

export function saveTicketDraft(draft: TicketDraft) {
  localStorage.setItem(draftKey, JSON.stringify(draft));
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
  const validSeries = integerIn(count, 1, maxSerials) && integerIn(start, 0, Number.MAX_SAFE_INTEGER) &&
    integerIn(increment, 1, Number.MAX_SAFE_INTEGER) && integerIn(digits, 1, 16) && Number.isSafeInteger(last) &&
    /^[\x20-\x7e]{0,18}$/.test(draft.prefix);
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
    : !validSeries ? `Use a quantity of 1–${maxSerials}, a valid number range and an ASCII prefix of up to 18 characters.` : "";
  return { sheet, serials, error, width, height, validSize };
}
