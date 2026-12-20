import { describe, expect, it } from "vitest";
import { promotionCaptionChoices } from "./captions";
import { promotionTemplate } from "./templates";
describe("three campaign caption directions", () => {
  it("produces distinct bilingual options from the same verified offer", () => {
    const facts = {
      ...promotionTemplate(0).facts,
      product: "Gold watch",
      original: "10000",
      sale: "7500",
      business: "Kivo",
      contact: "0771234567",
      validity: "20 December",
    };
    const choices = promotionCaptionChoices(facts, false);
    expect(choices).toHaveLength(3);
    expect(new Set(choices.map((c) => c.text)).size).toBe(3);
    for (const c of choices) {
      expect(c.text).toContain("Gold watch");
      expect(c.text).toContain("25%");
      expect(c.text).toContain("0771234567");
      expect(c.text).toContain("සිංහල");
      expect(c.text).not.toMatch(/free delivery|limited stock|today only/i);
    }
  });
  it("does not invent a discount, price or deadline when facts are empty", () => {
    const choices = promotionCaptionChoices(promotionTemplate(0).facts, false);
    for (const c of choices) {
      expect(c.text).not.toMatch(/\d|LKR|%|ends|limited stock/);
    }
  });
});
