import { describe, it, expect } from "vitest";
import { node, validDocument } from "./model";
import { promotionTemplate } from "./templates";
import {
  alignNodes,
  applyBrand,
  brandPalettes,
  campaignVariant,
  preflight,
} from "./proTools";
describe("promotion precision tools", () => {
  it("aligns only eligible layers and uses canvas bounds for one layer", () => {
    const a = node("rect", "A", 30, 10, 100, 40),
      b = node("rect", "B", 300, 90, 40, 50),
      locked = { ...node("rect", "Locked", 500, 300, 20, 20), locked: true };
    const result = alignNodes(
      [a, b, locked],
      [a.id, b.id, locked.id],
      "right",
      1080,
      1080,
    );
    expect(result[0].x + result[0].width).toBe(340);
    expect(result[1].x).toBe(300);
    expect(result[2]).toBe(locked);
    expect(alignNodes([a], [a.id], "centerX", 1080, 1080)[0].x).toBe(490);
  });
  it("distributes unequal widths by their actual gaps without reordering layers", () => {
    const list = [
      node("rect", "A", 20, 0, 50, 40),
      node("rect", "B", 200, 0, 100, 40),
      node("rect", "C", 500, 0, 80, 40),
    ];
    const result = alignNodes(
      list,
      list.map((n) => n.id),
      "distributeX",
      1080,
      1080,
    );
    expect(result.map((n) => n.id)).toEqual(list.map((n) => n.id));
    expect(result[1].x - (result[0].x + result[0].width)).toBe(
      result[2].x - (result[1].x + result[1].width),
    );
    expect(list[1].x).toBe(200);
  });
  it("applies brand fields without modifying images or locked artwork", () => {
    const d = promotionTemplate(12),
      locked = d.pages[0].nodes[0];
    locked.locked = true;
    const image = d.pages[0].nodes.find((n) => n.type === "image")!;
    const next = applyBrand(d, {
      ...brandPalettes[2],
      font: "Georgia",
      business: "Kivo",
      contact: "hello@example.test",
    });
    expect(next.pages[0].nodes.find((n) => n.id === image.id)).toBe(image);
    expect(next.pages[0].nodes[0]).toBe(locked);
    expect(next.facts.business).toBe("Kivo");
    expect(
      next.pages[0].nodes.find((n) => n.name === "Business name")?.text,
    ).toBe("Kivo");
    expect(validDocument(next)).toBe(true);
  });
  it("creates independent size-pack documents and preserves source IDs/data", () => {
    const d = promotionTemplate(10);
    for (let i = 0; i < 4; i++) {
      const copy = campaignVariant(d, i);
      expect(copy.id).not.toBe(d.id);
      expect(validDocument(copy)).toBe(true);
      expect(copy.pages[0].nodes[0].id).toBe(d.pages[0].nodes[0].id);
    }
    expect(d.width).toBe(1080);
    expect(() => campaignVariant(d, 9)).toThrow();
  });
  it("validates optional photo/typography properties while retaining legacy documents", () => {
    const d = promotionTemplate(0),
      image = d.pages[0].nodes.find((n) => n.type === "image")!;
    expect(validDocument(d)).toBe(true);
    Object.assign(image, {
      imageFit: "cover",
      flipX: true,
      brightness: 1.2,
      contrast: 0.9,
      saturation: 0,
    });
    expect(validDocument(d)).toBe(true);
    image.brightness = 9;
    expect(validDocument(d)).toBe(false);
  });
  it("reports missing photos, small text and overflow without blocking intentional crops", () => {
    const d = promotionTemplate(10);
    const issues = preflight(d, 0);
    expect(issues.some((s) => s.includes("photo/product"))).toBe(true);
    expect(issues.some((s) => s.includes("canvas"))).toBe(true);
    expect(d.pages[0].nodes.some((n) => n.hidden)).toBe(false);
  });
});
