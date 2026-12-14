import { describe, expect, it } from "vitest";
import { extractSignature } from "./signatureExtraction";
function photo(ink: [number, number, number] | null) {
  const width = 240,
    height = 180,
    pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4,
        v = Math.round(230 - x * 0.48 - y * 0.08);
      pixels.set([v + 8, v + 4, v, 255], p);
    }
  if (ink) {
    for (let y = 101; y <= 105; y++)
      for (let x = 58; x < 189; x++)
        pixels.set([...ink, 255], (y * width + x) * 4);
    for (let y = 86; y < 133; y++)
      for (let x = 117; x < 121; x++)
        pixels.set([...ink, 255], (y * width + x) * 4);
    for (let y = 12; y < 14; y++)
      for (let x = 15; x < 18; x++)
        pixels.set([...ink, 255], (y * width + x) * 4);
  }
  return { pixels, width, height };
}
describe("signature extraction from paper photos", () => {
  it("removes uneven gray/warm paper and shadows, crops to the blue handwriting and excludes distant dust", () => {
    const p = photo([22, 30, 90]);
    const result = extractSignature(p.pixels, p.width, p.height);
    expect(result.width).toBeLessThan(170);
    expect(result.height).toBeLessThan(90);
    expect(result.pixels[3]).toBe(0);
    let opaque = 0;
    for (let i = 0; i < result.pixels.length; i += 4)
      if (result.pixels[i + 3] > 200) {
        opaque++;
        expect(result.pixels[i + 2]).toBe(90);
      }
    expect(opaque).toBeGreaterThan(200);
  });
  it("retains black ink against a dark gradient instead of removing it with the paper", () => {
    const p = photo([12, 12, 12]);
    const result = extractSignature(p.pixels, p.width, p.height);
    let ink = 0;
    for (let i = 0; i < result.pixels.length; i += 4)
      if (result.pixels[i + 3] > 200 && result.pixels[i] === 12) ink++;
    expect(ink).toBeGreaterThan(200);
    expect(result.width).toBeLessThan(170);
  });
  it("preserves white ink and alpha in already-transparent PNGs", () => {
    const width = 50,
      height = 40,
      pixels = new Uint8ClampedArray(width * height * 4);
    for (let y = 18; y < 22; y++)
      for (let x = 10; x < 40; x++)
        pixels.set([255, 255, 255, 255], (y * width + x) * 4);
    const result = extractSignature(pixels, width, height);
    let white = 0;
    for (let i = 0; i < result.pixels.length; i += 4)
      if (result.pixels[i] === 255 && result.pixels[i + 3] === 255) white++;
    expect(white).toBe(120);
    expect(result.pixels[3]).toBe(0);
  });
  it("rejects blank paper and permits explicitly retaining an image background", () => {
    const p = photo(null);
    expect(() => extractSignature(p.pixels, p.width, p.height)).toThrow(
      "No clear signature",
    );
    const kept = extractSignature(p.pixels, p.width, p.height, false);
    let opaque = 0;
    for (let i = 3; i < kept.pixels.length; i += 4)
      if (kept.pixels[i] === 255) opaque++;
    expect(opaque).toBe(p.width * p.height);
  });
});
