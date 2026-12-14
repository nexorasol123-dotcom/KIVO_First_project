import type { Holiday, Language } from "./model";
export const months: Record<Language, string[]> = {
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  si: [
    "ජනවාරි",
    "පෙබරවාරි",
    "මාර්තු",
    "අප්‍රේල්",
    "මැයි",
    "ජූනි",
    "ජූලි",
    "අගෝස්තු",
    "සැප්තැම්බර්",
    "ඔක්තෝබර්",
    "නොවැම්බර්",
    "දෙසැම්බර්",
  ],
  ta: [
    "ஜனவரி",
    "பிப்ரவரி",
    "மார்ச்",
    "ஏப்ரல்",
    "மே",
    "ஜூன்",
    "ஜூலை",
    "ஆகஸ்ட்",
    "செப்டம்பர்",
    "அக்டோபர்",
    "நவம்பர்",
    "டிசம்பர்",
  ],
};
export const weekdays: Record<Language, string[]> = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  si: ["ඉරි", "සඳු", "අඟ", "බදා", "බ්‍රහ", "සිකු", "සෙන"],
  ta: ["ஞா", "தி", "செ", "பு", "வி", "வெ", "ச"],
};
export const isLeapYear = (year: number) =>
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
export function monthCells(
  year: number,
  month: number,
  monday = false,
): (number | null)[] {
  if (
    !Number.isInteger(year) ||
    year < 1600 ||
    year > 9999 ||
    !Number.isInteger(month) ||
    month < 0 ||
    month > 11
  )
    throw new Error("Year must be 1600–9999; month must be 0–11.");
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay(),
    offset = (first + (monday ? 6 : 0)) % 7,
    count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Array.from({ length: 42 }, (_, i) =>
    i >= offset && i < offset + count ? i - offset + 1 : null,
  );
}
export const dateKey = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
export function parseHolidays(text: string): Holiday[] {
  let rows: unknown;
  if (text.trim().startsWith("[")) rows = JSON.parse(text);
  else {
    const lines = text
      .replace(/^\uFEFF/, "")
      .trim()
      .split(/\r?\n/);
    if (lines.shift()?.toLowerCase() !== "date,name,type")
      throw new Error("Use date,name,type CSV headers or a JSON array.");
    rows = lines.map((line) => {
      const match =
        /^(\d{4}-\d{2}-\d{2}),("(?:[^"]|"")*"|[^,]*),([a-z]+)$/.exec(line);
      if (!match)
        throw new Error("Invalid CSV row. Quote names containing commas.");
      return {
        date: match[1],
        name: match[2].replace(/^"|"$/g, "").replaceAll('""', '"'),
        type: match[3],
      };
    });
  }
  if (!Array.isArray(rows) || rows.length > 2000)
    throw new Error("Import up to 2,000 holidays/events.");
  return rows.map((row) => {
    const h = row as Holiday;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(h.date || "");
    if (
      !match ||
      !h.name ||
      h.name.length > 160 ||
      !["public", "poya", "event", "birthday", "reminder"].includes(h.type)
    )
      throw new Error(
        "Each event needs a valid date, name and type: public, poya, event, birthday or reminder.",
      );
    const [y, m, d] = match.slice(1).map(Number);
    if (!monthCells(y, m - 1).includes(d))
      throw new Error(`Invalid date: ${h.date}`);
    return { date: h.date, name: h.name, type: h.type };
  });
}
