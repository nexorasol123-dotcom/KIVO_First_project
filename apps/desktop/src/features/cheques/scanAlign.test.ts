import { describe, it, expect } from "vitest";
import { analyseChequeScan } from "./chequeScanGeometry";
import { starter } from "./model";
describe("local cheque scan geometry", () => {
  it("suggests ruled text baselines and a regular eight-box date grid", () => {
    const w = 1000,
      h = 500,
      data = new Uint8ClampedArray(w * h * 4).fill(255);
    const pixel = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 40;
    };
    for (const y of [145, 210, 245]) for (let x = 45; x < 630; x++) pixel(x, y);
    for (const y of [35, 70]) for (let x = 660; x <= 980; x++) pixel(x, y);
    for (let x = 660; x <= 980; x += 40)
      for (let y = 35; y <= 70; y++) pixel(x, y);
    const layout = { ...starter(), offsetX: 1.5, offsetY: -2 };
    const result = analyseChequeScan(data, w, h, layout);
    expect(result.found).toContain("payee");
    expect(result.found).toContain("words");
    expect(result.found).toContain("date");
    expect(result.fields.payee?.y).toBeCloseTo(24.6, 1);
    expect(result.dateSpacing).toBeCloseTo(7.11, 1);
    expect(layout.offsetX).toBe(1.5);
    expect(layout.offsetY).toBe(-2);
  });
  it("does not invent detections on a blank or low-detail scan", () => {
    const r = analyseChequeScan(
      new Uint8ClampedArray(400 * 200 * 4).fill(255),
      400,
      200,
      starter(),
    );
    expect(r.found).toEqual([]);
    expect(Object.keys(r.fields)).toHaveLength(0);
    expect(r.notes.length).toBeGreaterThan(1);
  });
  it("bounds image work and rejects mismatched pixel data", () => {
    expect(() =>
      analyseChequeScan(new Uint8ClampedArray(4), 400, 200, starter()),
    ).toThrow();
  });
  it("rejects dense dark scans instead of treating the paper as an amount box", () => {
    const data = new Uint8ClampedArray(400 * 200 * 4);
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
    expect(analyseChequeScan(data, 400, 200, starter()).found).toEqual([]);
  });
});
