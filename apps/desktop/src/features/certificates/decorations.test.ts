import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { constrainDesignDelta, validLayout } from "./layout";
import { hasSinhala, sinhalaTracking } from "./sinhala";
import { initialFields, templates, validFields } from "./model";
describe("decorative certificate editing", () => {
  it("accepts bounded decorative scale/rotation/visibility and rejects invalid styles", () => {
    expect(
      validLayout({
        ribbon: { x: -40, y: 25, scale: 0.7, rotation: 15, hidden: false },
        seal: { hidden: true },
      }),
    ).toBe(true);
    for (const layout of [
      { seal: { rotation: 181 } },
      { frame: { hidden: "yes" } },
      { ribbon: { scale: 0 } },
      { topPanel: { rotation: NaN } },
    ])
      expect(validLayout(layout)).toBe(false);
  });
  it("allows deliberate edge bleed while keeping a visible portion of decorative elements", () => {
    expect(
      constrainDesignDelta(
        -30,
        -15,
        { x: 0, y: 0, width: 1200, height: 221 },
        1200,
        848,
      ),
    ).toEqual({ x: -30, y: -15 });
    expect(
      constrainDesignDelta(
        -5000,
        5000,
        { x: 0, y: 0, width: 1200, height: 221 },
        1200,
        848,
      ),
    ).toEqual({ x: -1176, y: 824 });
  });
  it("adds five Sinhala templates and validates the entire expanded library", () => {
    expect(templates).toHaveLength(18);
    expect(templates.filter((t) => t.language === "si")).toHaveLength(6);
    for (const t of templates) expect(validFields(initialFields(t))).toBe(true);
  });
});
describe("Sinhala font compatibility", () => {
  it("uses the updated Noto font and a bundled Abhaya Libre face", () => {
    const noto = readFileSync(
      new URL(
        "../../assets/fonts/NotoSansSinhala-Regular.ttf",
        import.meta.url,
      ),
    );
    expect(
      noto.includes(Buffer.from("Version 2.006", "utf16le").swap16()),
    ).toBe(true);
    expect(
      readFileSync(
        new URL("../../assets/fonts/AbhayaLibre-Regular.ttf", import.meta.url),
      ).length,
    ).toBeGreaterThan(10000);
  });
  it("disables tracking for Sinhala and mixed Unicode while retaining conjunct joiners", () => {
    const text = "ශ්‍රී ලංකාවේ ප්‍රධාන ශිෂ්‍ය ක්‍රමය · English";
    expect(hasSinhala(text)).toBe(true);
    expect(text.includes("\u200d")).toBe(true);
    expect(sinhalaTracking(text, 2)).toBe(0);
    expect(sinhalaTracking("CERTIFICATE", 2)).toBe(2);
  });
});
