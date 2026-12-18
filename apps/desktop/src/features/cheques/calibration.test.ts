import { describe, it, expect } from "vitest";
import { correctPrinterAlignment, rulerLength } from "./calibration";
import { starter, validLayout } from "./model";
describe("physical printer calibration", () => {
  it("corrects right/down drift in the opposite direction", () => {
    const result = correctPrinterAlignment(starter(), 2.5, 1.2, 100);
    expect(result.offsetX).toBe(-2.5);
    expect(result.offsetY).toBe(-1.2);
    const next = correctPrinterAlignment(result, -0.5, -0.2, 100);
    expect(next.offsetX).toBe(-2);
    expect(next.offsetY).toBe(-1);
  });
  it("inverts paper-axis correction for reversed feed without changing field placements", () => {
    const initial = { ...starter(), rotate: true, paper: "a4" as const };
    const result = correctPrinterAlignment(initial, 2, 1, 100);
    expect(result.offsetX).toBe(2);
    expect(result.offsetY).toBe(1);
    expect(result.fields).toEqual(initial.fields);
    expect(result.feedX).toBe(initial.feedX);
  });
  it("rejects printer scaling errors, invalid measurements and out-of-range correction", () => {
    expect(() => correctPrinterAlignment(starter(), 2, 1, 95)).toThrow(
      /scaled/,
    );
    expect(() =>
      correctPrinterAlignment(starter(), Infinity, 0, 100),
    ).toThrow();
    expect(() =>
      correctPrinterAlignment({ ...starter(), offsetX: 29 }, -5, 0, 100),
    ).toThrow(/range/);
    expect(rulerLength({ ...starter(), width: 100 })).toBe(88);
  });
  it("accepts older saved layouts while validating printer metadata", () => {
    expect(validLayout(starter())).toBe(true);
    expect(
      validLayout({
        ...starter(),
        printerName: "Epson L3250",
        trayName: "Rear",
      }),
    ).toBe(true);
    expect(validLayout({ ...starter(), printerName: 123 })).toBe(false);
  });
});
