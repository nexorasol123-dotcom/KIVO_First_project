import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { mkdirSync, readFileSync } from "node:fs";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PRINTFLOW_BROWSER
    ? { executablePath: process.env.PRINTFLOW_BROWSER }
    : {}),
});
const page = await browser.newPage({ viewport: { width: 1480, height: 1120 } });
page.setDefaultTimeout(25000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("dialog", (d) => d.accept());
mkdirSync("artifacts", { recursive: true });
async function fillSinhala() {
  for (const [label, value] of [
    ["සහතිකලාභියාගේ නම", "නදීෂා පෙරේරා"],
    ["ආයතනයේ / පාසලේ නම", "සියපත අධ්‍යාපන ආයතනය"],
    ["පාඨමාලාව / ජයග්‍රහණය", "නායකත්ව හා කුසලතා සංවර්ධනය"],
    ["අත්සන්කරුගේ නම", "කමල් පෙරේරා"],
  ])
    await page.getByRole("textbox", { name: label, exact: true }).fill(value);
}
async function exportPdf(path, portrait = false) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  await (await pending).saveAs(path);
  const pdf = await PDFDocument.load(readFileSync(path));
  if (
    pdf.getPageCount() !== 1 ||
    Math.abs(pdf.getPage(0).getWidth() - (portrait ? 595.2756 : 841.8898)) >
      0.01
  )
    throw new Error("Wrong PDF page dimensions");
}
try {
  await page.goto("http://127.0.0.1:5173/#certificates");
  await page.locator('[data-fonts-ready="true"]').waitFor();
  if ((await page.locator(".certificate-template-card").count()) !== 18)
    throw new Error("Expected eighteen templates");
  await page.screenshot({
    path: "artifacts/sinhala-six-designs-library.png",
    fullPage: true,
  });
  for (const [name, slug] of [
    ["Nelum Gold · නෙළුම්", "nelum"],
    ["Neela Lekha · නීල ලේඛා", "neela"],
    ["Araliya Merit · අරලිය", "araliya"],
    ["Sandun Honour · සඳුන්", "sandun"],
    ["Haritha Scholar · හරිත", "haritha"],
  ]) {
    await page
      .getByRole("button", { name: `Use ${name} template`, exact: true })
      .click();
    await fillSinhala();
    const ids = await page
      .locator(".certificate-canvas [data-edit-id]")
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-edit-id")));
    if (new Set(ids).size !== ids.length)
      throw new Error("Duplicate editable elements in " + name);
    await page
      .locator(".certificate-canvas svg")
      .screenshot({ path: `artifacts/sinhala-new-${slug}.png` });
    await page
      .getByRole("button", { name: "All templates", exact: true })
      .click();
  }
  await page
    .getByRole("button", {
      name: "Use Nelum Gold · නෙළුම් template",
      exact: true,
    })
    .click();
  await fillSinhala();
  const text = "ශ්‍රී ලංකාවේ ප්‍රධාන ශිෂ්‍ය ක්‍රමය";
  await page
    .getByRole("textbox", { name: "සහතිකයේ ප්‍රධාන ශීර්ෂය", exact: true })
    .fill(text);
  await page.getByRole("button", { name: "සැලසුම", exact: true }).click();
  await page
    .getByRole("combobox", { name: "සහතිකයේ අක්ෂර රටාව" })
    .selectOption("abhaya");
  const heading = page.locator(
    '.certificate-canvas [data-edit-id="heading"] text',
  );
  if (
    !(await heading.getAttribute("font-family")).includes("Abhaya Libre") ||
    (await heading.textContent()) !== text ||
    (await heading.getAttribute("letter-spacing")) !== "0"
  )
    throw new Error("Sinhala serif shaping setup is incorrect");
  await exportPdf("artifacts/sinhala-abhaya-fixed.pdf");
  await page
    .getByRole("combobox", { name: "සහතිකයේ අක්ෂර රටාව" })
    .selectOption("sinhala");
  if (
    !(await heading.getAttribute("font-family")).includes("Noto Sans Sinhala")
  )
    throw new Error("Sinhala sans choice was not applied");
  await exportPdf("artifacts/sinhala-noto-fixed.pdf");
  await page
    .getByRole("button", { name: "All templates", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Use Royal Azure template", exact: true })
    .click();
  for (const [label, value] of [
    ["Recipient name", "Alexandra Morgan"],
    ["Institution / organization", "Kivo Academy"],
    ["Course / achievement", "Creative Design"],
    ["Signatory name", "Emma Williams"],
  ])
    await page.getByRole("textbox", { name: label, exact: true }).fill(value);
  const select = page.getByRole("combobox", {
    name: "Selected certificate element",
  });
  await select.selectOption("ribbon");
  const ribbon = page.locator('.certificate-canvas [data-edit-id="ribbon"]');
  await ribbon.scrollIntoViewIfNeeded();
  const before = await ribbon.boundingBox();
  await page.mouse.move(before.x + before.width / 2, before.y + 30);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width / 2 + 45, before.y + 50, {
    steps: 10,
  });
  await page.mouse.up();
  const after = await ribbon.boundingBox();
  if (Math.abs(after.x - before.x - 45) > 3)
    throw new Error("Ribbon cannot be moved independently");
  await page
    .getByRole("spinbutton", { name: "Element size percent" })
    .fill("75");
  await page
    .getByRole("slider", { name: "Element rotation degrees" })
    .fill("12");
  if (
    !(await ribbon.getAttribute("transform")).includes("rotate(12)") ||
    !(await ribbon.getAttribute("transform")).includes("scale(0.75)")
  )
    throw new Error("Ribbon scale/rotation did not apply");
  await select.selectOption("seal");
  const handle = page.locator(".certificate-selection i").last();
  await handle.scrollIntoViewIfNeeded();
  const h = await handle.boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + 20, h.y + h.height / 2 + 20, {
    steps: 8,
  });
  await page.mouse.up();
  if (
    Number(
      await page
        .getByRole("spinbutton", { name: "Element size percent" })
        .inputValue(),
    ) <= 100
  )
    throw new Error("Corner resize handle did not resize the seal");
  await page.getByRole("checkbox", { name: "Show selected element" }).uncheck();
  if (
    (await page
      .locator('.certificate-canvas [data-edit-id="seal"]')
      .getAttribute("visibility")) !== "hidden"
  )
    throw new Error("Decoration visibility did not change");
  await select.selectOption("topPanel");
  await page
    .getByRole("region", { name: "Interactive certificate canvas" })
    .focus();
  await page.keyboard.press("Shift+ArrowLeft");
  if (
    !(
      await page
        .locator('.certificate-canvas [data-edit-id="topPanel"]')
        .getAttribute("transform")
    ).startsWith("translate(-10 0)")
  )
    throw new Error("Edge-bleed decorative positioning was blocked");
  await page.getByRole("button", { name: "Save design", exact: true }).click();
  await page.screenshot({
    path: "artifacts/design-elements-editor.png",
    fullPage: true,
  });
  await exportPdf("artifacts/design-elements-edited.pdf");
  await page.reload();
  await page.getByRole("button", { name: /^Saved designs/ }).click();
  await page
    .getByRole("button", {
      name: "Open saved design Alexandra Morgan",
      exact: true,
    })
    .click();
  if (
    !(
      await page
        .locator('.certificate-canvas [data-edit-id="ribbon"]')
        .getAttribute("transform")
    ).includes("rotate(12)") ||
    (await page
      .locator('.certificate-canvas [data-edit-id="seal"]')
      .getAttribute("visibility")) !== "hidden"
  )
    throw new Error("Decoration settings were not restored");
  await select.selectOption("seal");
  await page.getByRole("checkbox", { name: "Show selected element" }).check();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/design-elements-mobile.png",
    fullPage: true,
  });
  if (
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  )
    throw new Error("Decoration editor overflows mobile viewport");
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(
    "PASS: five new Sinhala designs; unique editable decorations; Abhaya/Noto font selection, Unicode joiners/tracking and PDFs; ribbon drag/resize/rotation; seal corner resizing/hiding; bleed positioning; saved layout restoration; mobile controls.",
  );
} finally {
  await browser.close();
}
