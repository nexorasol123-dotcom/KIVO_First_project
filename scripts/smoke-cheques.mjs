import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1700, height: 1100 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
mkdirSync("artifacts", { recursive: true });
async function download(name, file) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name, exact: true }).click();
  const d = await pending;
  await d.saveAs(file);
  return PDFDocument.load(readFileSync(file));
}
try {
  await page.goto(`${process.env.PRINTFLOW_TEST_URL || "http://127.0.0.1:5173"}/#cheques`);
  await page
    .getByRole("heading", { name: "Every cheque. Precisely placed." })
    .waitFor();
  assert.equal(
    await page
      .getByLabel("Bank template", { exact: true })
      .locator("option")
      .count(),
    15,
  );
  await page
    .getByLabel("Bank template", { exact: true })
    .selectOption("Sampath Bank");
  await page
    .getByLabel("Cheque payee", { exact: true })
    .fill("Kivo Technologies");
  await page.getByLabel("Cheque amount", { exact: true }).fill("12500.50");
  await page.getByLabel("Cheque date", { exact: true }).fill("2026-12-17");
  await page.getByLabel("Register cheque number",{exact:true}).fill("QA-000123");
  await page.getByLabel("Register account label",{exact:true}).fill("QA account");
  await page.getByLabel("Cheque operator",{exact:true}).fill("QA operator");
  await page
    .getByRole("button", { name: "Alignment test PDF", exact: true })
    .waitFor();
  await page.waitForFunction(() => !document.querySelector("[role=alert]"));
  assert(
    await page
      .getByRole("button", { name: "Export cheque overlay", exact: true })
      .isDisabled(),
  );
  const test = await download(
    "Alignment test PDF",
    "artifacts/cheque-alignment-test.pdf",
  );
  assert.equal(test.getPageCount(), 1);
  assert(Math.abs(test.getPage(0).getWidth() - 504) < 0.001);
  await page.getByLabel("Alignment verified", { exact: true }).check();
  await page
    .getByRole("button", { name: "Preview before printing", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Review cheque before printing" })
    .waitFor();
  assert(
    await page
      .getByRole("img", { name: "Cheque print layout preview", exact: true })
      .isVisible(),
  );
  assert.match(
    await page
      .getByRole("img", { name: "Cheque print layout preview", exact: true })
      .textContent(),
    /Kivo Technologies/,
  );
  await page
    .getByRole("button", { name: "Print overlay · paper view", exact: true })
    .click();
  assert(
    !(
      (await page
        .getByRole("img", { name: "Cheque print layout preview", exact: true })
        .textContent()) || ""
    ).includes("ILLUSTRATED"),
  );
  await page
    .getByRole("button", { name: "Filled cheque", exact: true })
    .click();
  await page.screenshot({
    path: "artifacts/cheque-review-dialog.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Confirm cheque preview", exact: true })
    .click();
  const final = await download(
    "Export cheque overlay",
    "artifacts/cheque-overlay.pdf",
  );
  assert(Math.abs(final.getPage(0).getHeight() - 252) < 0.001);
  await page.getByLabel("Cheque payee",{exact:true}).fill("Updated Payee");
  assert(await page.getByRole("button",{name:"Export cheque overlay",exact:true}).isDisabled());
  await page.getByLabel("Cheque payee",{exact:true}).fill("Kivo Technologies");
  await page
    .getByRole("button", { name: "Printer & alignment settings", exact: true })
    .click();
  await page.getByLabel("Shift right · mm", { exact: true }).fill("1.5");
  assert(
    await page
      .getByRole("button", { name: "Export cheque overlay", exact: true })
      .isDisabled(),
  );
  await page.getByLabel("Output paper", { exact: true }).selectOption("a4");
  const a4 = await download(
    "Alignment test PDF",
    "artifacts/cheque-a4-test.pdf",
  );
  assert(Math.abs(a4.getPage(0).getWidth() - 595.2756) < 0.01);
  await page
    .getByRole("button", { name: "Save bank / printer profile", exact: true })
    .click();
  const profiles = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("printflow-cheque-layouts-v1")),
  );
  assert.equal(profiles[0].offsetX, 1.5);
  assert(!JSON.stringify(profiles).includes("Kivo Technologies"));
  await page.screenshot({
    path: "artifacts/cheque-studio.png",
    fullPage: true,
  });
  await page.getByLabel("Cheque amount", { exact: true }).fill("0");
  await page.getByRole("alert").waitFor();
  assert(
    await page
      .getByRole("button", { name: "Alignment test PDF", exact: true })
      .isDisabled(),
  );
  await page.reload();
  await page
    .getByRole("button", { name: "Printer & alignment settings", exact: true })
    .click();
  await page
    .getByLabel("Bank template", { exact: true })
    .selectOption("Sampath Bank");
  assert.equal(
    await page.getByLabel("Shift right · mm", { exact: true }).inputValue(),
    "1.5",
  );
  assert.equal(
    await page.getByLabel("Cheque payee", { exact: true }).inputValue(),
    "",
  );
  await page.getByLabel("Cheque printer name",{exact:true}).fill("QA Printer");
  await page.getByLabel("Cheque printer tray",{exact:true}).fill("Rear feed");
  await page.getByLabel("Printed ruler measurement",{exact:true}).fill("95");
  await page.getByLabel("Observed right drift",{exact:true}).fill("2");
  await page.getByLabel("Observed down drift",{exact:true}).fill("1");
  await page.getByRole("button",{name:"Apply measured alignment correction",exact:true}).click();
  await page.getByText(/test ruler is scaled/).waitFor();
  assert.equal(await page.getByLabel("Shift right · mm",{exact:true}).inputValue(),"1.5");
  await page.getByLabel("Printed ruler measurement",{exact:true}).fill("100");
  await page.getByRole("button",{name:"Apply measured alignment correction",exact:true}).click();
  assert.equal(await page.getByLabel("Shift right · mm",{exact:true}).inputValue(),"-0.5");
  assert.equal(await page.getByLabel("Shift down · mm",{exact:true}).inputValue(),"-1");
  await page.getByRole("button",{name:"Save bank / printer profile",exact:true}).click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("printflow-cheque-layouts-v1")).length),2);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/cheque-studio-mobile.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: bank starters, exact-size PDF, A4 placement, calibration confirmation reset, invalid amount guard, saved profile and ephemeral payment details. No print jobs sent.",
  );
} finally {
  await browser.close();
}
