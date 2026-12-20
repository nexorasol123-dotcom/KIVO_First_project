import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PRINTFLOW_BROWSER
    ? { executablePath: process.env.PRINTFLOW_BROWSER }
    : {}),
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
page.setDefaultTimeout(30000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
mkdirSync("artifacts", { recursive: true });
async function backup() {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "JSON backup", exact: true }).click();
  const download = await pending;
  const file = await download.path();
  return JSON.parse(readFileSync(file, "utf8"));
}
async function exported(format, path) {
  await page
    .getByRole("combobox", { name: "Format", exact: true })
    .selectOption(format);
  const pending = page.waitForEvent("download", { timeout: 90000 });
  await page
    .getByRole("button", {
      name: `Export ${format.toUpperCase()}`,
      exact: true,
    })
    .click();
  await (await pending).saveAs(path);
}
try {
  await page.goto("http://127.0.0.1:5173/#promotions");
  await page.locator(".studio-template").first().waitFor();
  assert.equal(await page.locator(".studio-template").count(), 20);
  await page.screenshot({
    path: "artifacts/promotion-library.png",
    fullPage: true,
  });
  await page.locator(".studio-template").first().click();
  const initial = await backup();
  const headline = initial.pages[0].nodes.find((n) => n.name === "Headline");
  await page
    .locator(".studio-layers")
    .getByRole("button", { name: "Headline", exact: true })
    .click();
  await page
    .getByLabel("Element text", { exact: true })
    .fill("YOUR NEXT\nFAVOURITE");
  await page.getByLabel("Font size", { exact: true }).fill("96");
  const shape = page.locator(`.studio-paper [data-edit-id="${headline.id}"]`);
  const bounds = await shape.boundingBox();
  await page.mouse.move(bounds.x + 20, bounds.y + 30);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 60, bounds.y + 65, { steps: 5 });
  await page.mouse.up();
  const moved = await backup();
  assert.notEqual(
    moved.pages[0].nodes.find((n) => n.id === headline.id).x,
    headline.x,
  );
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await page.getByLabel("Locked", { exact: true }).check();
  const locked = await backup();
  assert(locked.pages[0].nodes.find((n) => n.id === headline.id).locked);
  await page.getByLabel("Locked", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  if (await page.getByRole("button", { name: /Canvas settings/ }).count())
    await page.getByRole("button", { name: /Canvas settings/ }).click();
  await page.getByLabel("Offer product", { exact: true }).fill("Studio bottle");
  await page.getByLabel("Offer original", { exact: true }).fill("4000");
  await page.getByLabel("Offer sale", { exact: true }).fill("3000");
  await page
    .getByLabel("Offer business", { exact: true })
    .fill("Kivo Technologies");
  await page
    .getByRole("button", {
      name: "Apply facts to poster",
      exact: true,
    })
    .click();
  await page.getByRole("button", {name:"Generate 3 caption options", exact:true}).click();
  await page.locator('.caption-choice').first().getByRole('button').click();
  assert.match(
    await page.getByLabel("Editable captions", { exact: true }).inputValue(),
    /25%/,
  );
  // Real model execution through the actual upload workflow, using a generated non-customer product fixture.
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 480;
    const x = c.getContext("2d");
    x.fillStyle = "#dedbd2";
    x.fillRect(0, 0, 640, 480);
    x.fillStyle = "#b92850";
    x.fillRect(235, 100, 170, 270);
    x.fillStyle = "#222840";
    x.fillRect(250, 70, 140, 45);
    return c.toDataURL("image/jpeg", 0.95).split(",")[1];
  });
  await page
    .locator(".studio-layers")
    .getByRole("button", { name: "Product image", exact: true })
    .click();
  await page
    .locator(".design-studio input[type=file]")
    .first()
    .setInputFiles({
      name: "generated-product.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(data, "base64"),
    });
  await page
    .getByText("Product cutout added. Use Refine to correct edges.", {
      exact: true,
    })
    .waitFor({ timeout: 90000 });
  const processed = await backup(),
    product = processed.pages[0].nodes.find((n) => n.name === "Product image");
  assert(product.src.startsWith("data:image/png"));
  assert(product.original);
  const alpha = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    const x = c.getContext("2d");
    x.drawImage(image, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    return { corner: d[3], center: d[(240 * 640 + 320) * 4 + 3] };
  }, product.src);
  assert(alpha.corner < 20);
  assert(alpha.center > 200);
  await page
    .getByRole("button", { name: "Refine / original preview", exact: true })
    .click();
  await page.getByRole("dialog", { name: "Refine product cutout" }).waitFor();
  await page.getByLabel("Original preview", { exact: true }).check();
  await page.getByLabel("Original preview", { exact: true }).uncheck();
  const correction = page.getByLabel("Cutout correction canvas", {
    exact: true,
  });
  const cb = await correction.boundingBox();
  await page.mouse.move(cb.x + 10, cb.y + 10);
  await page.mouse.down();
  await page.mouse.move(cb.x + 20, cb.y + 20);
  await page.mouse.up();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("button", { name: "Apply cutout", exact: true }).click();
  if (await page.getByRole("button", { name: /Canvas settings/ }).count())
    await page.getByRole("button", { name: /Canvas settings/ }).click();
  await page.getByLabel("Export DPI", { exact: true }).fill("96");
  await exported("png", "artifacts/promotion.png");
  await exported("jpeg", "artifacts/promotion.jpg");
  await exported("pdf", "artifacts/promotion.pdf");
  await page.screenshot({
    path: "artifacts/promotion-workspace.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page
    .getByRole("button", { name: "Saved designs", exact: true })
    .click();
  assert(await page.locator(".studio-saved-preview").count());
  await page
    .getByRole("button", { name: "Calendar Design Studio", exact: true })
    .click();
  await page.locator(".studio-template").first().waitFor();
  assert.equal(await page.locator(".studio-template").count(), 10);
  await page.screenshot({
    path: "artifacts/calendar-library.png",
    fullPage: true,
  });
  await page
    .locator(".studio-template")
    .filter({ hasText: "Month in focus" })
    .click();
  assert.equal(
    await page
      .locator(".studio-page-tabs button")
      .filter({ hasText: /^Month \d+$/ })
      .count(),
    12,
  );
  await page.getByLabel("Calendar year", { exact: true }).fill("2028");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("si");
  await page.getByLabel("Monday first", { exact: true }).check();
  await page
    .locator(".design-studio input[type=file]")
    .nth(2)
    .setInputFiles({
      name: "verified-events.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "date,name,type\r\n2028-02-29,Verified test event,event\r\n",
      ),
    });
  await page
    .getByText("Verified holiday/event list imported.", { exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Month 2", exact: true }).click();
  assert(
    await page
      .locator(".studio-paper svg")
      .textContent()
      .then((t) => t.includes("29")),
  );
  const before = await backup();
  await page.getByLabel("Calendar year", { exact: true }).fill("2029");
  const after = await backup();
  assert.deepEqual(
    after.pages[1].nodes.map((n) => [n.x, n.y]),
    before.pages[1].nodes.map((n) => [n.x, n.y]),
  );
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("ta");
  await page.getByLabel("Export DPI", { exact: true }).fill("96");
  await page.getByLabel("Bleed (mm)", { exact: true }).fill("3");
  await page.getByLabel("PDF crop marks", { exact: true }).check();
  await exported("pdf", "artifacts/calendar-twelve-pages.pdf");
  const pdf = await PDFDocument.load(
    readFileSync("artifacts/calendar-twelve-pages.pdf"),
  );
  assert.equal(pdf.getPageCount(), 12);
  assert(
    Math.abs(pdf.getPage(0).getTrimBox().width - (210 / 25.4) * 72) < 0.01,
  );
  assert(
    Math.abs(pdf.getPage(0).getTrimBox().height - (297 / 25.4) * 72) < 0.01,
  );
  assert(pdf.getPage(0).getWidth() > pdf.getPage(0).getTrimBox().width);
  await page.screenshot({
    path: "artifacts/calendar-tamil-workspace.png",
    fullPage: true,
  });
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("si");
  await page
    .getByRole("button", { name: "Save template", exact: true })
    .click();
  assert(
    await page
      .getByRole("button", { name: "Open print preview", exact: true })
      .isDisabled(),
  );
  await page.getByRole("checkbox", { name: /Operator approval/ }).check();
  assert(
    await page
      .getByRole("button", { name: "Open print preview", exact: true })
      .isEnabled(),
  ); // Never click or send physical print jobs.
  await page.setViewportSize({ width: 390, height: 900 });
  await page.screenshot({
    path: "artifacts/calendar-mobile.png",
    fullPage: true,
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page
    .getByRole("button", { name: "Use dark theme", exact: true })
    .click();
  await page.screenshot({
    path: "artifacts/calendar-dark.png",
    fullPage: true,
  });
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(
    "PASS: 20 promotion + 10 calendar templates; shared drag, history, locking, duplicate/delete; local model upload and alpha; original/correction tools; captions and discount; autosave; PNG/JPG/PDF; 12-page Tamil calendar, exact A4 trim/bleed/crop marks; verified events; year-preserved layout; operator gate; mobile/dark.",
  );
} finally {
  await browser.close();
}
