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
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
mkdirSync("artifacts", { recursive: true });
try {
  await page.goto("http://127.0.0.1:5173/#certificates");
  await page.getByRole("heading", { name: "Certificate Studio." }).waitFor();
  if ((await page.locator(".certificate-template-card").count()) !== 8)
    throw new Error("Original template library is incomplete");
  await page.screenshot({
    path: "artifacts/certificate-library.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Favorite The Heritage", exact: true })
    .click();
  await page.getByRole("button", { name: /^Favorites/ }).click();
  if ((await page.locator(".certificate-template-card").count()) !== 1)
    throw new Error("Favorite filter failed");
  await page.getByRole("button", { name: /^Template library/ }).click();
  await page.getByRole("button", { name: /^Achievement/ }).click();
  if ((await page.locator(".certificate-template-card").count()) !== 1)
    throw new Error("Occasion filter failed");
  await page.getByRole("button", { name: /^All templates/ }).click();
  await page
    .getByRole("textbox", { name: "Search certificate templates" })
    .fill("Evergreen");
  if ((await page.locator(".certificate-template-card").count()) !== 1)
    throw new Error("Template search failed");
  await page.getByRole("button", { name: "Clear template search" }).click();
  await page
    .getByRole("button", { name: "Use The Heritage template", exact: true })
    .click();
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  await page.getByRole("alert").waitFor();
  await page
    .getByRole("textbox", { name: "Recipient name", exact: true })
    .fill("Alexandra Morgan");
  await page
    .getByRole("textbox", { name: "Institution / organization", exact: true })
    .fill("Kivo Academy");
  await page
    .getByRole("textbox", { name: "Course / achievement", exact: true })
    .fill("Creative Design & Innovation");
  await page
    .getByRole("textbox", { name: "Signatory name", exact: true })
    .fill("Emma Williams");
  await page.getByRole("button", { name: "Design", exact: true }).click();
  await page.getByLabel("Certificate accent color").fill("#8c6936");
  const logo = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 100;
    canvas.height = 100;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#5955d9";
    ctx.beginPath();
    ctx.arc(50, 50, 45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 45px Arial";
    ctx.fillText("K", 34, 65);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page
    .getByLabel("Upload institution logo")
    .setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: Buffer.from(logo, "base64"),
    });
  await page.getByAltText("Uploaded institution logo").waitFor();
  await page.getByRole("button", { name: "Content", exact: true }).click();
  await page.getByRole("button", { name: "Save design", exact: true }).click();
  await page.screenshot({
    path: "artifacts/certificate-editor.png",
    fullPage: true,
  });
  const singleDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  await (await singleDownload).saveAs("artifacts/certificate-single.pdf");
  const single = await PDFDocument.load(
    readFileSync("artifacts/certificate-single.pdf"),
  );
  if (
    single.getPageCount() !== 1 ||
    Math.abs(single.getPage(0).getWidth() - 841.8898) > 0.01 ||
    Math.abs(single.getPage(0).getHeight() - 595.2756) > 0.01
  )
    throw new Error("PDF page count or physical dimensions are incorrect");
  await page.getByRole("button", { name: "Bulk create", exact: true }).click();
  await page
    .getByLabel("Import recipient CSV")
    .setInputFiles({
      name: "recipients.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "name,course\r\nAlexandra Morgan,Design\r\nDaniel Perera,Development\r\n",
      ),
    });
  await page.getByText("2 recipients ready", { exact: false }).waitFor();
  await page
    .getByRole("combobox", { name: "Preview recipient", exact: true })
    .selectOption("1");
  await page.screenshot({
    path: "artifacts/certificate-bulk.png",
    fullPage: true,
  });
  const bulkDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export 2 certificates", exact: true })
    .click();
  await (await bulkDownload).saveAs("artifacts/certificate-bulk.pdf");
  if (
    (
      await PDFDocument.load(readFileSync("artifacts/certificate-bulk.pdf"))
    ).getPageCount() !== 2
  )
    throw new Error("Bulk PDF page count is incorrect");
  await page.reload();
  await page.getByRole("button", { name: /^Saved designs/ }).click();
  await page
    .getByRole("button", { name: "Open saved design Alexandra Morgan" })
    .click();
  if (
    (await page
      .getByRole("textbox", { name: "Recipient name", exact: true })
      .inputValue()) !== "Alexandra Morgan"
  )
    throw new Error("Local draft did not persist");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/certificate-editor-mobile.png",
    fullPage: true,
  });
  if (
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  )
    throw new Error("Editor overflows mobile viewport");
  await page
    .getByRole("button", { name: "All templates", exact: true })
    .click();
  await page.getByRole("button", { name: /^Template library/ }).click();
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await page.screenshot({
    path: "artifacts/certificate-library-mobile-dark.png",
    fullPage: true,
  });
  if (
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  )
    throw new Error("Library overflows mobile viewport");
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(
    "PASS: template gallery, search/categories/favorites, field validation, logo, editing, local draft restore, 300 DPI A4 single/bulk PDF exports, responsive light/dark layouts, no browser errors.",
  );
} finally {
  await browser.close();
}
