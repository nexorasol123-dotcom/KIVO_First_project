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
mkdirSync("artifacts", { recursive: true });
async function stats() {
  const src = await page
    .getByAltText("Primary signature image", { exact: true })
    .getAttribute("src");
  return page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
    let transparent = 0,
      ink = 0,
      blue = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] === 0) transparent++;
      if (pixels[i + 3] > 100) {
        ink++;
        if (pixels[i + 2] > Math.max(pixels[i], pixels[i + 1]) + 8) blue++;
      }
    }
    return {
      width: c.width,
      height: c.height,
      transparent: transparent / (c.width * c.height),
      ink,
      blue: blue / Math.max(1, ink),
      src: source,
    };
  }, src);
}
try {
  await page.goto("http://127.0.0.1:5173/#certificates");
  await page
    .getByRole("button", { name: "Use Onyx Prestige template", exact: true })
    .click();
  for (const [label, value] of [
    ["Recipient name", "Alexandra Morgan"],
    ["Institution / organization", "Kivo Academy"],
    ["Course / achievement", "Creative Design"],
    ["Signatory name", "Emma Williams"],
  ])
    await page.getByRole("textbox", { name: label, exact: true }).fill(value);
  await page.getByRole("button", { name: "Design", exact: true }).click();
  const synthetic = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 1000;
    const ctx = c.getContext("2d");
    const paper = ctx.createLinearGradient(0, 0, 800, 400);
    paper.addColorStop(0, "#e8e5d9");
    paper.addColorStop(1, "#706f64");
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 800, 1000);
    ctx.strokeStyle = "#19285e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(170, 610);
    ctx.bezierCurveTo(280, 420, 290, 720, 590, 540);
    ctx.bezierCurveTo(530, 520, 260, 680, 190, 590);
    ctx.stroke();
    return c.toDataURL("image/png").split(",")[1];
  });
  const input = page.getByLabel("Upload primary signature");
  await input.setInputFiles(
    process.env.PRINTFLOW_SIGNATURE_PHOTO || {
      name: "shadow-photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(synthetic, "base64"),
    },
  );
  await page.getByAltText("Primary signature image", { exact: true }).waitFor();
  const result = await stats();
  if (
    !result.src.startsWith("data:image/png;") ||
    result.width < result.height * 1.15 ||
    result.transparent < 0.7 ||
    result.ink < 150 ||
    result.blue < 0.7
  )
    throw new Error(
      "Signature extraction retained paper/shadows or lost the ink: " +
        JSON.stringify({ ...result, src: undefined }),
    );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG", exact: true }).click();
  await (await download).saveAs("artifacts/signature-photo-clean.png");
  await page.screenshot({
    path: "artifacts/signature-photo-editor.png",
    fullPage: true,
  });
  const pdfDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  await (await pdfDownload).saveAs("artifacts/signature-photo-certificate.pdf");
  if (
    (
      await PDFDocument.load(
        readFileSync("artifacts/signature-photo-certificate.pdf"),
      )
    ).getPageCount() !== 1
  )
    throw new Error("Clean signature PDF failed");
  await input.setInputFiles({
    name: "already-transparent.png",
    mimeType: "image/png",
    buffer: Buffer.from(result.src.split(",")[1], "base64"),
  });
  await page.waitForFunction(
    (previous) =>
      document.querySelector(".signature-processing") === null &&
      document
        .querySelector('img[alt="Primary signature image"]')
        ?.getAttribute("src")
        ?.startsWith("data:image/png;"),
    result.src,
  );
  const retained = await stats();
  if (Math.abs(retained.ink - result.ink) > Math.max(10, result.ink * 0.03))
    throw new Error("Transparent PNG ink was changed");
  await input.setInputFiles({
    name: "opaque-shadow.png",
    mimeType: "image/png",
    buffer: Buffer.from(synthetic, "base64"),
  });
  await page.waitForFunction(
    () => !document.querySelector(".signature-processing"),
  );
  const png = await stats();
  if (png.transparent < 0.7)
    throw new Error("Opaque PNG paper was not removed");
  await page.setViewportSize({ width: 390, height: 844 });
  if (
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  )
    throw new Error("Signature UI overflows mobile");
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(
    "PASS: " +
      (process.env.PRINTFLOW_SIGNATURE_PHOTO
        ? "provided private phone photo"
        : "shadow-photo fixture") +
      ", transparent ink-only PNG, automatic crop, alpha/blue-ink checks, PNG download, actual certificate PDF, existing PNG preservation, opaque PNG extraction, mobile controls.",
  );
  console.log(
    JSON.stringify({
      width: result.width,
      height: result.height,
      transparent: result.transparent,
      inkPixels: result.ink,
      blueInkRatio: result.blue,
    }),
  );
} finally {
  await browser.close();
}
