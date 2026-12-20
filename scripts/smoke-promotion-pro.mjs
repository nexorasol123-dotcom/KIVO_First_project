import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PRINTFLOW_BROWSER
    ? { executablePath: process.env.PRINTFLOW_BROWSER }
    : {}),
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
mkdirSync("artifacts", { recursive: true });
async function backup() {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "JSON backup", exact: true }).click();
  return JSON.parse(readFileSync(await (await pending).path(), "utf8"));
}
try {
  await page.goto("http://127.0.0.1:5173/#promotions");
  await page.locator(".studio-template").first().waitFor();
  assert.equal(await page.locator(".studio-template").count(), 20);
  await page.screenshot({
    path: "artifacts/promotion-pro-library.png",
    fullPage: true,
  });
  const json = await page.evaluate(async () => {
    const { promotionTemplate } = await import(
      "/src/features/design/templates.ts"
    );
    const d = promotionTemplate(12);
    const c = document.createElement("canvas");
    c.width = 200;
    c.height = 400;
    const x = c.getContext("2d");
    x.fillStyle = "#d83259";
    x.fillRect(0, 0, 100, 400);
    x.fillStyle = "#2b61d6";
    x.fillRect(100, 0, 100, 400);
    const n = d.pages[0].nodes.find((n) => n.type === "image");
    n.src = c.toDataURL();
    n.original = n.src;
    return JSON.stringify(d);
  });
  await page
    .locator(".design-studio input[type=file]")
    .nth(1)
    .setInputFiles({
      name: "editable-legacy.json",
      mimeType: "application/json",
      buffer: Buffer.from(json),
    });
  await page
    .getByRole("textbox", { name: "Design name", exact: true })
    .waitFor();
  const initial = await backup();
  assert(
    initial.pages[0].nodes.find((n) => n.type === "image").brightness ===
      undefined,
  );
  for (const name of ["Business name", "Headline", "Offer line"])
    await page
      .getByRole("checkbox", { name: `Group ${name}`, exact: true })
      .check();
  await page.getByRole("button", { name: "Left", exact: true }).click();
  let d = await backup();
  const picked = d.pages[0].nodes.filter((n) =>
    ["Business name", "Headline", "Offer line"].includes(n.name),
  );
  assert.equal(new Set(picked.map((n) => n.x)).size, 1);
  await page
    .getByRole("button", { name: "Space evenly Y", exact: true })
    .click();
  await page
    .getByRole("region", { name: "Interactive design canvas", exact: true })
    .focus();
  await page.keyboard.press("Control+d");
  let copied = await backup();
  assert.equal(copied.pages[0].nodes.length, initial.pages[0].nodes.length + 3);
  await page
    .getByRole("region", { name: "Interactive design canvas", exact: true })
    .focus();
  await page.keyboard.press("Delete");
  d = await backup();
  assert.equal(d.pages[0].nodes.length, initial.pages[0].nodes.length);
  await page
    .locator(".studio-layers")
    .getByRole("button", { name: "Headline", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Text alignment", exact: true })
    .selectOption("center");
  await page.getByLabel("Text line spacing", { exact: true }).fill("1.5");
  await page.getByLabel("Text letter spacing", { exact: true }).fill("2");
  await page.getByRole("checkbox", { name: "Underline", exact: true }).check();
  d = await backup();
  assert.equal(
    d.pages[0].nodes.find((n) => n.name === "Headline").textAlign,
    "center",
  );
  const heading = page.locator(
    `.studio-paper [data-edit-id="${d.pages[0].nodes.find((n) => n.name === "Headline").id}"] text`,
  );
  assert.equal(await heading.getAttribute("text-anchor"), "middle");
  await page
    .locator(".studio-layers")
    .getByRole("button", { name: "Product image", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Image fit", exact: true })
    .selectOption("cover");
  await page
    .getByRole("checkbox", { name: "Flip horizontally", exact: true })
    .check();
  await page.getByLabel("Image saturation", { exact: true }).fill("0");
  await page.getByLabel("Image brightness", { exact: true }).fill("1.2");
  d = await backup();
  const image = d.pages[0].nodes.find((n) => n.type === "image");
  assert.equal(image.saturation, 0);
  assert.equal(image.imageFit, "cover");
  assert.equal(
    await page
      .locator(`.studio-paper [data-edit-id="${image.id}"] image`)
      .getAttribute("preserveAspectRatio"),
    "xMidYMid slice",
  );
  await page
    .getByText("Brand kit & instant colorways", { exact: true })
    .click();
  await page
    .getByRole("button", { name: "Brand palette Ocean electric", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Brand business", exact: true })
    .fill("Kivo Technologies");
  await page
    .getByRole("textbox", { name: "Brand contact", exact: true })
    .fill("hello@example.test");
  await page
    .getByRole("button", { name: "Save brand kit", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Apply brand to all pages", exact: true })
    .click();
  d = await backup();
  assert.equal(d.facts.business, "Kivo Technologies");
  assert.equal(d.pages[0].nodes.find((n) => n.type === "image").src, image.src);
  assert.equal(d.background, "#092c48");
  await page.getByText("Campaign size pack", { exact: true }).click();
  await page
    .getByRole("button", { name: "Create campaign variants", exact: true })
    .click();
  await page.getByText(/3 editable campaign variants saved/).waitFor();
  await page.getByRole("button", { name: /Canvas settings/ }).click();
  await page
    .getByRole("spinbutton", { name: "Export DPI", exact: true })
    .fill("96");
  await page
    .getByRole("combobox", { name: "Format", exact: true })
    .selectOption("pdf");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  await (await pending).saveAs("artifacts/promotion-pro.pdf");
  assert.equal(
    (
      await PDFDocument.load(readFileSync("artifacts/promotion-pro.pdf"))
    ).getPageCount(),
    1,
  );
  await page.screenshot({
    path: "artifacts/promotion-pro-editor.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page
    .getByRole("button", { name: "Saved designs", exact: true })
    .click();
  assert.equal(await page.locator(".studio-saved-preview").count(), 4);
  await page
    .locator(".studio-saved-preview")
    .filter({ hasText: "Story / status" })
    .click();
  assert.equal((await backup()).height, 1920);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.screenshot({
    path: "artifacts/promotion-pro-mobile.png",
    fullPage: true,
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(
    "PASS: 20 promotion templates, legacy JSON compatibility, multi alignment/distribution, batch keyboard duplicate/delete, advanced typography, photo crop/flip/color adjustments, brand persistence, independent campaign variants, PDF and mobile.",
  );
} finally {
  await browser.close();
}
