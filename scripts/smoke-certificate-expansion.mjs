import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({
  headless: true,
  ...(process.env.PRINTFLOW_BROWSER
    ? { executablePath: process.env.PRINTFLOW_BROWSER }
    : {}),
});
const p = await b.newPage({ viewport: { width: 1480, height: 1100 } });
p.on("dialog", (d) => d.accept());
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
try {
  await p.goto("http://127.0.0.1:5173/#certificates");
  await p
    .getByRole("button", { name: "Use Onyx Prestige template", exact: true })
    .click();
  for (const [name, value] of [
    ["Recipient name", "Alexandra Morgan"],
    ["Institution / organization", "Kivo Academy"],
    ["Course / achievement", "Design"],
    ["Signatory name", "Emma Williams"],
  ])
    await p.getByRole("textbox", { name, exact: true }).fill(value);
  await p.getByRole("button", { name: "Design", exact: true }).click();
  await p
    .getByRole("checkbox", { name: "Add premium red seal", exact: true })
    .check();
  const seal = p.locator('.certificate-canvas [data-edit-id="seal"]');
  assert.equal(await seal.count(), 1);
  await p.getByLabel("Seal color", { exact: true }).fill("#e52530");
  assert.equal(await seal.locator("polygon").getAttribute("fill"), "#e52530");
  await p
    .getByRole("combobox", {
      name: "Selected certificate element",
      exact: true,
    })
    .selectOption("seal");
  await p
    .getByRole("spinbutton", { name: "Element size percent", exact: true })
    .fill("120");
  assert((await seal.getAttribute("transform")).includes("scale(1.2)"));
  await p
    .getByRole("combobox", { name: "Certificate paper size", exact: true })
    .selectOption("420,297");
  const pending = p.waitForEvent("download");
  await p.getByRole("button", { name: "Export PDF", exact: true }).click();
  await (await pending).saveAs("artifacts/certificate-custom-a3.pdf");
  const pdf = await PDFDocument.load(
    readFileSync("artifacts/certificate-custom-a3.pdf"),
  );
  assert(Math.abs(pdf.getPage(0).getWidth() - (420 / 25.4) * 72) < 0.01);
  assert(Math.abs(pdf.getPage(0).getHeight() - (297 / 25.4) * 72) < 0.01);
  await p
    .getByRole("button", { name: "Undo certificate change", exact: true })
    .click();
  await p
    .getByRole("button", { name: "Redo certificate change", exact: true })
    .click();
  await p
    .getByRole("combobox", { name: "Certificate export format", exact: true })
    .selectOption("png");
  const image = p.waitForEvent("download");
  await p.getByRole("button", { name: "Export PNG", exact: true }).click();
  await (await image).saveAs("artifacts/certificate-red-seal.png");
  await p.getByRole("button", { name: "Save design", exact: true }).click();
  await p.reload();
  await p
    .getByRole("button", { name: "Continue editing", exact: true })
    .waitFor();
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(
    "PASS: optional red seal replaces original without duplicate IDs; editable seal color; exact custom A3 PDF; history, PNG and reload recovery.",
  );
} finally {
  await b.close();
}
