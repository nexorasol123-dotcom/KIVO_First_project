import { describe, expect, it } from "vitest";
import { constrainDelta, pointRatio, validLayout } from "./layout";
import { removeWhitePaper } from "./signatures";
import { initialFields, templates, validFields } from "./model";
describe("certificate editing data", () => {
  it("validates finite bounded coordinates, sizes and supported element IDs", () => {
    expect(
      validLayout({
        heading: { x: 45, y: -30, fontSize: 60 },
        logo: { scale: 1.8 },
      }),
    ).toBe(true);
    for (const invalid of [
      { heading: { x: Infinity } },
      { heading: { fontSize: 0 } },
      { logo: { scale: 8 } },
      { unknown: { x: 1 } },
      { recipient: { transform: "script" } },
      [],
    ])
      expect(validLayout(invalid)).toBe(false);
  });
  it("keeps drag deltas inside landscape and portrait paper boundaries", () => {
    expect(
      constrainDelta(
        999,
        -999,
        { x: 100, y: 80, width: 200, height: 40 },
        848,
        1200,
      ),
    ).toEqual({ x: 548, y: -80 });
    expect(
      constrainDelta(
        -999,
        999,
        { x: 100, y: 80, width: 200, height: 40 },
        1200,
        848,
      ),
    ).toEqual({ x: -100, y: 728 });
    expect(pointRatio(false) * 1200).toBeCloseTo((297 / 25.4) * 72);
    expect(pointRatio(true) * 848).toBeCloseTo((210 / 25.4) * 72);
  });
  it("rejects signature URLs outside normalized PNG data and accepts editing fields", () => {
    const fields = initialFields(templates[0]);
    expect(
      validFields({ ...fields, signature: "https://example.com/sign.jpg" }),
    ).toBe(false);
    expect(
      validFields({ ...fields, signature: "data:image/jpeg;base64,AAAA" }),
    ).toBe(false);
    expect(
      validFields({
        ...fields,
        signature: "data:image/png;base64,AAAA",
        layout: {
          recipient: { x: 20, y: 40, fontSize: 64 },
          signature: { scale: 1.5 },
        },
      }),
    ).toBe(true);
  });
});
describe("signature paper transparency", () => {
  it("removes white paper while retaining black/blue ink and existing transparent pixels", () => {
    const pixels = new Uint8ClampedArray([
      255, 255, 255, 255, 0, 0, 0, 255, 20, 45, 180, 255, 0, 0, 0, 0, 230, 230,
      230, 255,
    ]);
    removeWhitePaper(pixels);
    expect(pixels[3]).toBe(0);
    expect(pixels[7]).toBe(255);
    expect(pixels[11]).toBe(255);
    expect(pixels[15]).toBe(0);
    expect(pixels[19]).toBeGreaterThan(0);
    expect(pixels[19]).toBeLessThan(255);
  });
});
