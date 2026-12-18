import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  amountCents,
  amountWords,
  dateDigits,
  starter,
  validLayout,
  MM,
  textFields,
  sampleBanks,
} from "./model";
import { chequePdf, compose } from "./pdf";
const details = {
  payee: "Kivo Technologies",
  amount: "12500.50",
  date: "2026-12-17",
  crossing: true,
  reference: "internal-only",
};
describe("Sri Lanka cheque printing", () => {
  it("composes all six sample-inspired layouts for the supplied large-amount example", async () => {
    const positions = new Set<string>();
    for (const bank of sampleBanks) {
      const layout = starter(bank);
      const result = await compose(layout, {
        ...details,
        payee: "Roy Ang",
        amount: "12345678.00",
      });
      expect(
        result.lines.filter((l) => l.field === "words").length,
      ).toBeLessThanOrEqual(2);
      positions.add(JSON.stringify(layout.fields));
      expect(validLayout(layout)).toBe(true);
    }
    expect(positions.size).toBe(6);
  });
  it("converts exact cents to words without floating-point rounding", () => {
    expect(amountCents("0.01")).toBe(1);
    expect(amountCents("12500.50")).toBe(1250050);
    expect(amountWords("12500.50")).toBe(
      "Rupees Twelve Thousand Five Hundred and Cents Fifty Only",
    );
    expect(amountWords("100000000")).toBe("Rupees One Hundred Million Only");
    expect(amountWords("0.25")).toBe("Rupees Zero and Cents Twenty-Five Only");
    for (const amount of [
      "0",
      "-5",
      "1.001",
      "NaN",
      "Infinity",
      "1e5",
      "1,000",
      "100000000.01",
    ])
      expect(() => amountCents(amount)).toThrow();
  });
  it("validates real dates and stores day-month-year box order", () => {
    expect(dateDigits("2026-12-17")).toBe("17122026");
    expect(dateDigits("2028-02-29")).toBe("29022028");
    for (const d of ["2026-02-29", "2026-13-01", "2026-04-31", ""])
      expect(() => dateDigits(d)).toThrow();
  });
  it("rejects malformed imported layouts and invalid payees", () => {
    expect(validLayout(starter())).toBe(true);
    expect(validLayout({ ...starter(), offsetX: Infinity })).toBe(false);
    expect(validLayout({ ...starter(), fields: {} })).toBe(false);
    expect(validLayout({ ...starter(), dateSpacing: 20 })).toBe(false);
    expect(() => textFields({ ...details, payee: "" })).toThrow();
    expect(() =>
      textFields({ ...details, payee: "Name\nSecond line" }),
    ).toThrow();
  });
  it("exports a 7 by 3.5 inch overlay and an A4 carrier without layout drift", async () => {
    const layout = starter(),
      compiled = await compose(layout, details);
    expect(
      compiled.lines
        .filter((l) => l.field === "date")
        .map((l) => l.text)
        .join(""),
    ).toBe("17122026");
    expect(compiled.lines.some((l) => l.text.includes("internal-only"))).toBe(
      false,
    );
    const pdf = await PDFDocument.load(await chequePdf(layout, details));
    expect(pdf.getPage(0).getWidth()).toBeCloseTo(504, 6);
    expect(pdf.getPage(0).getHeight()).toBeCloseTo(252, 6);
    const a4 = await PDFDocument.load(
      await chequePdf({ ...layout, paper: "a4" }, details, true),
    );
    expect(a4.getPage(0).getWidth()).toBeCloseTo(210 * MM, 6);
    expect(a4.getPage(0).getHeight()).toBeCloseTo(297 * MM, 6);
  });
  it("refuses clipping, oversized text, reserved-band printing and invalid paper placement", async () => {
    const d = starter();
    await expect(compose({ ...d, offsetX: 30 }, details)).rejects.toThrow();
    await expect(
      compose(
        { ...d, fields: { ...d.fields, payee: { ...d.fields.payee, y: 80 } } },
        details,
      ),
    ).rejects.toThrow(/reserved/);
    await expect(
      compose(d, { ...details, payee: "Very long payee name ".repeat(6) }),
    ).rejects.toThrow(/fit|wide/);
    await expect(
      chequePdf({ ...d, paper: "a4", feedX: 100 }, details),
    ).rejects.toThrow(/paper/);
  });
  it("keeps user text positions and sizes stable across test and production rendering", async () => {
    const a = await compose(starter(), details),
      b = await compose({ ...starter(), offsetX: 1.5, offsetY: 2 }, details);
    expect(a.lines).toEqual(b.lines);
    expect(a.lines.some((l) => l.field === "crossing")).toBe(true);
    const noCross = await compose(starter(), { ...details, crossing: false });
    expect(noCross.lines.some((l) => l.field === "crossing")).toBe(false);
  });
  it("rejects overlapping fields and exports reversed-feed output", async () => {
    const d = starter();
    await expect(
      compose(
        {
          ...d,
          fields: { ...d.fields, amount: { ...d.fields.amount, x: 24, y: 29 } },
        },
        details,
      ),
    ).rejects.toThrow(/overlaps/);
    const reversed = await PDFDocument.load(
      await chequePdf({ ...d, rotate: true }, details),
    );
    expect(reversed.getPage(0).getWidth()).toBeCloseTo(504, 6);
  });
});
