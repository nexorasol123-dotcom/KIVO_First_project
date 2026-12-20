import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { rulerLength } from "./calibration";
import {
  fieldNames,
  MM,
  textFields,
  validLayout,
  type ChequeDetails,
  type ChequeLayout,
} from "./model";

export type PrintedLine = {
  field: string;
  text: string;
  x: number;
  y: number;
  size: number;
  width?: number;
};
export async function compose(layout: ChequeLayout, details: ChequeDetails) {
  if (!validLayout(layout))
    throw Error(
      "Invalid cheque layout. Restore a starter or import a valid profile.",
    );
  const pdf = await PDFDocument.create(),
    font = await pdf.embedFont(StandardFonts.Helvetica),
    values = textFields(details),
    lines: PrintedLine[] = [];
  for (const key of fieldNames) {
    const p = layout.fields[key];
    if (!values[key]) continue;
    if (key === "date") {
      if (
        layout.dateSpacing * 7 + font.widthOfTextAtSize("8", p.size) / MM >
        p.width
      )
        throw Error(
          "Date digits exceed the date field. Increase field width or reduce date spacing.",
        );
      [...values.date].forEach((text, i) =>
        lines.push({
          field: key,
          text,
          x: p.x + i * layout.dateSpacing,
          y: p.y,
          size: p.size,
        }),
      );
    } else {
      const wrapped: string[] = [];
      let line = "";
      for (const word of values[key].split(/\s+/)) {
        if (font.widthOfTextAtSize(word, p.size) > p.width * MM)
          throw Error(
            `${key}: text is too wide. Widen the field or reduce its font size.`,
          );
        const next = line ? line + " " + word : word;
        if (font.widthOfTextAtSize(next, p.size) > p.width * MM) {
          wrapped.push(line);
          line = word;
        } else line = next;
      }
      if (line) wrapped.push(line);
      if (wrapped.length > (key === "words" ? 2 : 1))
        throw Error(
          `${key}: text does not fit. Widen the field or reduce its font size.`,
        );
      wrapped.forEach((text, i) =>
        lines.push({
          field: key,
          text,
          x: p.x,
          y: p.y + i * (p.lineGap ?? (p.size * 1.35) / MM),
          size: p.size,
        }),
      );
    }
  }
  for (const line of lines) {
    const x = line.x + layout.offsetX,
      y = line.y + layout.offsetY;
    if (
      x < 0 ||
      y - line.size / MM < 0 ||
      x + font.widthOfTextAtSize(line.text, line.size) / MM > layout.width ||
      y > layout.height - 16
    )
      throw Error(
        `${line.field}: outside cheque bounds or in the reserved bottom band. Adjust alignment.`,
      );
  }
  for (let i = 0; i < lines.length; i++)
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i],
        b = lines[j];
      if (a.field === b.field) continue;
      const aw = font.widthOfTextAtSize(a.text, a.size) / MM,
        bw = font.widthOfTextAtSize(b.text, b.size) / MM;
      if (
        a.x < b.x + bw &&
        b.x < a.x + aw &&
        a.y - a.size / MM < b.y &&
        b.y - b.size / MM < a.y
      )
        throw Error(
          `${a.field} overlaps ${b.field}. Move the fields apart before printing.`,
        );
    }
  return {
    pdf,
    font,
    lines: lines.map((l) => ({
      ...l,
      width: font.widthOfTextAtSize(l.text, l.size) / MM,
    })),
  };
}
export async function chequePdf(
  layout: ChequeLayout,
  details: ChequeDetails,
  test = false,
): Promise<Uint8Array> {
  const { pdf, font, lines } = await compose(layout, details);
  const width = layout.paper === "a4" ? 210 : layout.width,
    height = layout.paper === "a4" ? 297 : layout.height;
  const x = layout.paper === "a4" ? layout.feedX : 0,
    y = layout.paper === "a4" ? layout.feedY : 0;
  if (x + layout.width > width || y + layout.height > height)
    throw Error(
      "Cheque placement exceeds the selected paper. Reduce feed offsets.",
    );
  const page = pdf.addPage([width * MM, height * MM]);
  function pos(px: number, py: number) {
    const a = layout.rotate ? layout.width - px : px,
      b = layout.rotate ? layout.height - py : py;
    return { x: (x + a) * MM, y: (height - y - b) * MM };
  }
  if (test) {
    const ruler = rulerLength(layout),
      baseline = (height - y - layout.height + 8) * MM;
    page.drawLine({
      start: { x: (x + 6) * MM, y: baseline },
      end: { x: (x + 6 + ruler) * MM, y: baseline },
      thickness: 0.6,
    });
    for (const mark of [0, ruler])
      page.drawLine({
        start: { x: (x + 6 + mark) * MM, y: baseline - 2 },
        end: { x: (x + 6 + mark) * MM, y: baseline + 2 },
        thickness: 0.6,
      });
    page.drawText(`${ruler} mm SCALE CHECK - measure end to end`, {
      x: (x + 6) * MM,
      y: baseline + 4,
      size: 7,
      font,
    });
    page.drawRectangle({
      x: x * MM,
      y: (height - y - layout.height) * MM,
      width: layout.width * MM,
      height: layout.height * MM,
      borderWidth: 0.6,
      borderColor: rgb(0.5, 0.5, 0.5),
    });
    page.drawText("ALIGNMENT TEST - PLAIN PAPER ONLY", {
      x: (x + 4) * MM,
      y: (height - y - 5) * MM,
      size: 8,
      font,
      color: rgb(0.5, 0.5, 0.5),
    });
    for (let i = 0; i <= layout.width; i += 10)
      page.drawLine({
        start: { x: (x + i) * MM, y: (height - y) * MM },
        end: { x: (x + i) * MM, y: (height - y - 2) * MM },
        thickness: 0.4,
        color: rgb(0.6, 0.6, 0.6),
      });
  }
  const { degrees } = await import("pdf-lib");
  for (const line of lines)
    page.drawText(line.text, {
      ...pos(line.x + layout.offsetX, line.y + layout.offsetY),
      font,
      size: line.size,
      color: rgb(0, 0, 0),
      rotate: degrees(layout.rotate ? 180 : 0),
    });
  pdf.setTitle(test ? "Cheque alignment test" : "Cheque text overlay");
  return pdf.save();
}
