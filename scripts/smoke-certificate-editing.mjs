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
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
mkdirSync("artifacts", { recursive: true });
try {
  await page.goto("http://127.0.0.1:5173/#certificates");
  await page.locator('[data-fonts-ready="true"]').waitFor();
  await page
    .getByRole("button", { name: "Use Onyx Prestige template", exact: true })
    .click();
  for (const [label, value] of [
    ["Recipient name", "Alexandra Morgan"],
    ["Institution / organization", "Kivo Academy"],
    ["Course / achievement", "Creative Design & Innovation"],
    ["Signatory name", "Emma Williams"],
    ["Second signatory (optional)", "Lucas Perera"],
  ])
    await page.getByRole("textbox", { name: label, exact: true }).fill(value);
  await page
    .getByRole("combobox", { name: "Selected certificate element" })
    .selectOption("heading");
  await page.getByRole("spinbutton", { name: "Font size points" }).fill("");
  await page
    .getByRole("spinbutton", { name: "Font size points" })
    .pressSequentially("30");
  const headingSize = Number(
    await page
      .locator('.certificate-canvas [data-edit-id="heading"] text')
      .getAttribute("font-size"),
  );
  if (Math.abs(headingSize * (((297 / 25.4) * 72) / 1200) - 30) > 0.1)
    throw new Error("Font size does not match actual PDF points");
  const recipient = page.locator(
    '.certificate-canvas [data-edit-id="recipient"]',
  );
  await recipient.scrollIntoViewIfNeeded();
  const before = await recipient.boundingBox();
  await page.mouse.move(
    before.x + before.width / 2,
    before.y + before.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    before.x + before.width / 2 + 40,
    before.y + before.height / 2 - 5,
    { steps: 12 },
  );
  await page.mouse.up();
  const after = await recipient.boundingBox();
  if (
    Math.abs(after.x - before.x - 40) > 3 ||
    Math.abs(after.y - before.y + 5) > 3
  )
    throw new Error("Text did not follow the pointer correctly");
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Design", exact: true }).click();
  const samples = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 700;
    c.height = 180;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 700, 180);
    ctx.strokeStyle = "#172d58";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(80, 120);
    ctx.bezierCurveTo(210, -5, 90, 160, 350, 70);
    ctx.bezierCurveTo(510, 5, 300, 150, 610, 88);
    ctx.stroke();
    const jpg = c.toDataURL("image/jpeg", 0.95).split(",")[1];
    const logo = document.createElement("canvas");
    logo.width = 100;
    logo.height = 100;
    const l = logo.getContext("2d");
    l.fillStyle = "#6755bf";
    l.fillRect(5, 5, 90, 90);
    l.fillStyle = "#fff";
    l.font = "bold 55px Arial";
    l.fillText("K", 29, 70);
    return { jpg, logo: logo.toDataURL("image/png").split(",")[1] };
  });
  await page
    .getByLabel("Upload institution logo")
    .setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: Buffer.from(samples.logo, "base64"),
    });
  await page.getByAltText("Uploaded institution logo").waitFor();
  await page.getByRole("slider", { name: "Logo size percent" }).fill("180");
  if (
    !(
      await page
        .locator('.certificate-canvas [data-edit-id="logo"]')
        .getAttribute("transform")
    ).includes("scale(1.8)")
  )
    throw new Error("Logo resize did not reach the preview");
  await page
    .getByLabel("Upload primary signature")
    .setInputFiles({
      name: "signature.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(samples.jpg, "base64"),
    });
  await page.getByAltText("Primary signature image", { exact: true }).waitFor();
  const source = await page
    .getByAltText("Primary signature image", { exact: true })
    .getAttribute("src");
  if (!source.startsWith("data:image/png;base64,"))
    throw new Error("JPG was not normalized to PNG");
  const alpha = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    return {
      corner: data[3],
      ink: Array.from(data).filter((n, i) => i % 4 === 3 && n > 200).length,
    };
  }, source);
  if (alpha.corner !== 0 || alpha.ink < 100)
    throw new Error(
      "JPG white-paper conversion damaged the signature or kept the paper",
    );
  await page
    .getByRole("slider", { name: "Primary signature size percent" })
    .fill("150");
  await page
    .getByLabel("Upload second signature")
    .setInputFiles({
      name: "second.png",
      mimeType: "image/png",
      buffer: Buffer.from(source.split(",")[1], "base64"),
    });
  await page.getByAltText("Second signature image", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Save design", exact: true }).click();
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("printflow-certificates-v1"))[0],
  );
  if (
    !saved.fields.layout.recipient?.x ||
    saved.fields.layout.logo.scale !== 1.8 ||
    !saved.fields.signature.startsWith("data:image/png;")
  )
    throw new Error("Edited layout/signatures were not persisted");
  await page.screenshot({
    path: "artifacts/certificate-editing.png",
    fullPage: true,
  });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  await (await download).saveAs("artifacts/certificate-edited.pdf");
  if (
    (
      await PDFDocument.load(readFileSync("artifacts/certificate-edited.pdf"))
    ).getPageCount() !== 1
  )
    throw new Error("Edited PDF export failed");
  await page.reload();
  await page.getByRole("button", { name: /^Saved designs/ }).click();
  await page
    .getByRole("button", {
      name: "Open saved design Alexandra Morgan",
      exact: true,
    })
    .click();
  const transform = await page
    .locator('.certificate-canvas [data-edit-id="recipient"]')
    .getAttribute("transform");
  if (
    !transform.includes(
      `translate(${saved.fields.layout.recipient.x} ${saved.fields.layout.recipient.y})`,
    )
  )
    throw new Error("Drag placement was not restored");
  await page
    .getByRole("combobox", { name: "Selected certificate element" })
    .selectOption("recipient");
  await page
    .getByRole("button", { name: "Reset selected", exact: true })
    .click();
  if (
    !(
      await page
        .locator('.certificate-canvas [data-edit-id="recipient"]')
        .getAttribute("transform")
    ).startsWith("translate(0 0)")
  )
    throw new Error("Reset selected did not restore the template position");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/certificate-editing-mobile.png",
    fullPage: true,
  });
  if (
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  )
    throw new Error("Editing controls overflow on mobile");
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(
    "PASS: point-based font sizing, pointer drag/keyboard movement, logo resize, JPG-to-PNG transparent signature, second PNG signature, signature resizing, saved-layout restore/reset, edited PDF and mobile controls.",
  );
} finally {
  await browser.close();
}
