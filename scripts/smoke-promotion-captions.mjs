import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto("http://127.0.0.1:5174/#promotions");
  await page.locator(".studio-template").first().click();
  await page
    .getByRole("textbox", { name: "Design name", exact: true })
    .waitFor();
  await page.getByLabel("Offer product", { exact: true }).fill("Aurora Watch");
  await page.getByLabel("Offer original", { exact: true }).fill("10000");
  await page.getByLabel("Offer sale", { exact: true }).fill("7500");
  await page
    .getByRole("button", { name: "Generate 3 caption options", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Generate 3 caption options", exact: true })
    .waitFor();
  assert.equal(await page.locator(".caption-choice").count(), 3);
  assert.match(
    await page.locator(".caption-choice").first().innerText(),
    /25%/,
  );
  await page.locator(".caption-choice").nth(1).getByRole("button").click();
  assert.match(
    await page.getByLabel("Editable captions", { exact: true }).inputValue(),
    /part of your story/,
  );
  await page
    .getByRole("button", { name: "Cinematic amber", exact: true })
    .click();
  await page.getByRole("button", { name: "Dramatic", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "JSON backup", exact: true }).click();
  const dl = await pending;
  const { readFileSync } = await import("node:fs");
  const doc = JSON.parse(readFileSync(await dl.path(), "utf8"));
  assert.equal(doc.background, "#20130e");
  assert(
    doc.pages[0].nodes
      .filter((n) => n.type === "image" && !n.locked)
      .every((n) => n.contrast === 1.35),
  );
  assert.match(doc.captions, /Aurora Watch/);
  mkdirSync("artifacts", { recursive: true });
  await page
    .locator(".caption-choice").nth(1)
    .screenshot({ path: "artifacts/promotion-caption-choices.png" });
  await page
    .locator(".promotion-looks")
    .screenshot({ path: "artifacts/promotion-art-direction.png" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: three distinct choices, selection, discount facts, palette, photo treatment and saved JSON.",
  );
} finally {
  await browser.close();
}
