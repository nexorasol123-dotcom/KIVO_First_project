import { describe, expect, it } from "vitest";
import { monthCells, isLeapYear, parseHolidays } from "./calendar";
import { discount, resizeDocument, toPixels, validDocument } from "./model";
import { calendarTemplate, promotionTemplate, templateList } from "./templates";
import { captionFallback } from "./captions";
describe("deterministic calendar engine", () => {
  it("handles century leap years and Sunday/Monday offsets", () => {
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2028)).toBe(true);
    expect(monthCells(2028, 1).filter(Boolean)).toHaveLength(29);
    expect(monthCells(2100, 1).filter(Boolean)).toHaveLength(28);
    expect(monthCells(2027, 0)[5]).toBe(1);
    expect(monthCells(2027, 0, true)[4]).toBe(1);
  });
  it("matches UTC weekdays and day counts over a full 400-year Gregorian cycle", () => {
    for (let y = 2000; y < 2400; y++)
      for (let m = 0; m < 12; m++) {
        const cells = monthCells(y, m);
        expect(cells.indexOf(1)).toBe(new Date(Date.UTC(y, m, 1)).getUTCDay());
        expect(cells.filter(Boolean)).toHaveLength(
          new Date(Date.UTC(y, m + 1, 0)).getUTCDate(),
        );
      }
  });
  it("requires real imported holiday dates and preserves Poya classification", () => {
    expect(
      parseHolidays(
        'date,name,type\n2028-02-29,"User event, verified",poya',
      )[0],
    ).toEqual({
      date: "2028-02-29",
      name: "User event, verified",
      type: "poya",
    });
    for (const date of ["2027-02-29", "2028-04-31", "2028-13-01", "2028-01-00"])
      expect(() =>
        parseHolidays(
          JSON.stringify([{ date, name: "Invalid", type: "event" }]),
        ),
      ).toThrow();
    expect(() => monthCells(1599, 0)).toThrow();
  });
});
describe("editable documents", () => {
  it("ships complete distinct editable template libraries with unique layers and no reference-image backgrounds", () => {
    for (const kind of ["promotion", "calendar"] as const) {
      expect(templateList(kind)).toHaveLength(kind === "promotion" ? 20 : 10);
      for (let i = 0; i < templateList(kind).length; i++) {
        const d =
          kind === "promotion" ? promotionTemplate(i) : calendarTemplate(i);
        expect(validDocument(d)).toBe(true);
        expect(d.pages[0].nodes.length).toBeGreaterThan(5);
        expect(d.pages.flatMap((p) => p.nodes).every((n) => !n.src)).toBe(true);
      }
    }
  });
  it("preserves layout when year changes, and converts physical dimensions exactly", () => {
    const doc = calendarTemplate(3),
      positions = doc.pages.map((p) => p.nodes.map((n) => [n.x, n.y]));
    doc.year = 2032;
    expect(doc.pages.map((p) => p.nodes.map((n) => [n.x, n.y]))).toEqual(
      positions,
    );
    expect(toPixels(25.4, "mm")).toBeCloseTo(96);
    expect(toPixels(2.54, "cm")).toBeCloseTo(96);
    expect(toPixels(1, "in")).toBe(96);
    const next = resizeDocument(doc, doc.width * 2, doc.height * 2, true);
    expect(next.pages[0].nodes[2].fontSize).toBe(
      doc.pages[0].nodes[2].fontSize * 2,
    );
    expect(resizeDocument(doc, 2000, 2000, false).pages[0].nodes).toEqual(
      doc.pages[0].nodes,
    );
  });
  it("rejects invalid import data, external images and out-of-range dimensions", () => {
    const d = promotionTemplate(0);
    expect(validDocument({ ...d, width: NaN })).toBe(false);
    d.pages[0].nodes[0].src = "https://external.invalid/image.png";
    expect(validDocument(d)).toBe(false);
  });
});
describe("fact-based captions", () => {
  it("calculates only valid discounts and omits missing prices and invented deadlines", () => {
    expect(discount("1000", "750")).toBe(25);
    for (const [a, b] of [
      ["", "5"],
      ["0", "0"],
      ["100", "150"],
      ["100", "-2"],
      ["x", "5"],
    ])
      expect(discount(a, b)).toBeNull();
    const facts = promotionTemplate(0).facts;
    const result = captionFallback(
      { ...facts, product: "Handmade vase", business: "Kivo" },
      "Urgent",
      false,
    );
    expect(result).toContain("සිංහල");
    expect(result).toContain("Handmade vase");
    expect(result).not.toContain("LKR");
    expect(result).not.toContain("ends");
    expect(result).not.toMatch(/\d/);
  });
});
