import type { ChequeLayout, Field, Placement } from "./model";
export interface ScanSuggestion {
  fields: Partial<Record<Field, Placement>>;
  dateSpacing?: number;
  found: string[];
  notes: string[];
}
// Local geometric line detection, not OCR. Perspective, faint or occupied lines can fail.
export function analyseChequeScan(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  layout: ChequeLayout,
): ScanSuggestion {
  if (
    width < 200 ||
    height < 80 ||
    width * height > 4000000 ||
    data.length !== width * height * 4
  )
    throw Error("Use a clear cropped cheque image (at least 200 × 80 pixels).");
  const ink = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return (
      data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 < 195 &&
      data[i + 3] > 128
    );
  };
  let sampled = 0,
    dark = 0;
  for (let y = 0; y < height; y += 8)
    for (let x = 0; x < width; x += 8) {
      sampled++;
      if (ink(x, y)) dark++;
    }
  if (dark / sampled > 0.45)
    return {
      fields: {},
      found: [],
      notes: [
        "The scan is too dark or dense for reliable rule detection. Use a brighter, clean blank scan or align manually.",
      ],
    };
  function runs(x0: number, x1: number, y: number) {
    let best = { start: x0, length: 0 },
      start = x0,
      gaps = 0;
    for (let x = x0; x < x1; x++) {
      if (ink(x, y)) gaps = 0;
      else gaps++;
      if (gaps > 2) start = x + 1;
      const length = x - start;
      if (length > best.length) best = { start, length };
    }
    return best;
  }
  function rows(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    fraction: number,
  ) {
    const found: { y: number; start: number; length: number }[] = [];
    for (let y = y0; y < y1; y++) {
      const r = runs(x0, x1, y);
      if (r.length < (x1 - x0) * fraction) continue;
      const prev = found[found.length - 1];
      if (prev && y - prev.y < height * 0.012) {
        if (r.length > prev.length) Object.assign(prev, { y, ...r });
      } else found.push({ y, ...r });
    }
    return found;
  }
  const result: ScanSuggestion = {
    fields: {},
    found: [],
    notes: [
      "Suggestions require visual review and a fresh plain-paper test. Existing printer offsets are preserved.",
    ],
  };
  const body = rows(
    Math.floor(width * 0.035),
    Math.floor(width * 0.64),
    Math.floor(height * 0.21),
    Math.floor(height * 0.62),
    0.72,
  );
  const spaced = body.filter(
    (r, i) => i === 0 || r.y - body[i - 1].y > height * 0.025,
  );
  if (spaced.length >= 2) {
    for (const [key, index] of [
      ["payee", 0],
      ["words", 1],
    ] as const) {
      const row = spaced[index],
        old = layout.fields[key];
      result.fields[key] = {
        ...old,
        x: Math.max(
          7,
          Math.round((row.start / width) * layout.width * 10) / 10,
        ),
        y: Math.round(((row.y / height) * layout.height - 1.2) * 10) / 10,
      };
      result.found.push(key);
    }
    if (spaced.length >= 3) {
      const gap = ((spaced[2].y - spaced[1].y) / height) * layout.height;
      if (gap >= 3 && gap <= 12)
        result.fields.words = {
          ...result.fields.words!,
          lineGap: Math.round(gap * 10) / 10,
        };
    }
  } else
    result.notes.push(
      "Payee / words rules were not clear enough. Keep or manually position those fields.",
    );
  const dateRows = rows(
    Math.floor(width * 0.59),
    Math.floor(width * 0.99),
    Math.floor(height * 0.035),
    Math.floor(height * 0.24),
    0.65,
  );
  let gridFound = false;
  for (let r = 0; r < dateRows.length - 1 && !gridFound; r++) {
    const top = dateRows[r].y,
      bottom = dateRows[r + 1].y;
    if (bottom - top < height * 0.025 || bottom - top > height * 0.12) continue;
    const columns: number[] = [];
    for (let x = Math.floor(width * 0.59); x < width * 0.99; x++) {
      let count = 0;
      for (let y = top; y <= bottom; y++) if (ink(x, y)) count++;
      if (
        count > (bottom - top) * 0.72 &&
        (columns.length === 0 ||
          x - columns[columns.length - 1] > width * 0.004)
      )
        columns.push(x);
    }
    for (let k = 0; k + 8 < columns.length; k++) {
      const group = columns.slice(k, k + 9),
        step = (group[8] - group[0]) / 8,
        spacing = (step / width) * layout.width;
      if (
        spacing < 2 ||
        spacing > 8 ||
        group
          .slice(1)
          .some((x, i) => Math.abs(x - group[i] - step) > step * 0.22)
      )
        continue;
      result.fields.date = {
        ...layout.fields.date,
        x:
          Math.round(((group[0] + step * 0.22) / width) * layout.width * 10) /
          10,
        y: Math.round(((bottom / height) * layout.height - 1.2) * 10) / 10,
        width: Math.min(
          layout.width,
          Math.round(((step * 8) / width) * layout.width * 10) / 10,
        ),
      };
      result.dateSpacing = Math.round(spacing * 100) / 100;
      result.found.push("date");
      gridFound = true;
      break;
    }
  }
  if (!gridFound)
    result.notes.push(
      "Eight date boxes were not reliably detected; use the bank's current date placement.",
    );
  const amountRows = rows(
    Math.floor(width * 0.66),
    Math.floor(width * 0.97),
    Math.floor(height * 0.3),
    Math.floor(height * 0.62),
    0.7,
  );
  if (amountRows.length >= 2) {
    const a = amountRows[0],
      b = amountRows.find((p) => p.y - a.y > height * 0.045);
    if (b) {
      result.fields.amount = {
        ...layout.fields.amount,
        x: Math.round(((a.start / width) * layout.width + 2) * 10) / 10,
        y: Math.round(((a.y + b.y) / 2 / height) * layout.height + 1),
        width: Math.max(
          20,
          Math.min(
            layout.width - (a.start / width) * layout.width - 5,
            (a.length / width) * layout.width - 4,
          ),
        ),
      };
      result.found.push("amount");
    }
  }
  if (!result.fields.amount)
    result.notes.push(
      "Amount box not confidently detected; review the existing amount field.",
    );
  return result;
}
