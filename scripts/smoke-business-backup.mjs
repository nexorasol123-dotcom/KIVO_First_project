import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const source = await browser.newContext({
    viewport: { width: 1600, height: 1100 },
  }),
  page = await source.newPage();
page.setDefaultTimeout(25000);
const base = process.env.PRINTFLOW_TEST_URL || "http://127.0.0.1:5174";
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
mkdirSync("artifacts", { recursive: true });
const read = () =>
  page.evaluate(async () => {
    const m = await import("/src/features/business/storage.ts");
    return m.readBusiness();
  });
async function download(p, name, file) {
  const wait = p.waitForEvent("download");
  await p.getByRole("button", { name, exact: true }).click();
  const d = await wait;
  await d.saveAs(file);
  return file;
}
try {
  await page.goto(base + "/#business");
  await page
    .getByRole("button", { name: "Business details", exact: true })
    .click();
  await page
    .getByLabel("Business studio", { exact: true })
    .fill("Kivo Print QA");
  await page
    .getByLabel("Business address", { exact: true })
    .fill("Colombo, Sri Lanka");
  await page.getByLabel("Business phone", { exact: true }).fill("0770000000");
  await page
    .getByLabel("Business operator", { exact: true })
    .fill("QA Operator");
  await page
    .getByRole("button", { name: "Save business details", exact: true })
    .click();
  await page.getByRole("button", { name: "Calculator", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Use this price in a quotation",
      exact: false,
    })
    .click();
  await page
    .getByLabel("Document customer", { exact: true })
    .fill("QA Customer");
  await page.getByLabel("Document discount", { exact: true }).fill("100");
  await page
    .getByRole("button", { name: "Save & preview document", exact: true })
    .click();
  await page
    .getByRole("img", { name: "Quotation preview", exact: true })
    .waitFor();
  let state = await read();
  assert.equal(state.documents.length, 1);
  assert.equal(state.documents[0].lines[0].unitCents, 280143);
  const multiple = page.waitForEvent("download");
  await page.evaluate(async () => {
    const store = await import("/src/features/business/storage.ts"),
      art = await import("/src/features/business/DocumentArtwork.tsx"),
      files = await import("/src/features/design/files.ts");
    const s = await store.readBusiness();
    const d = {
      ...s.documents[0],
      lines: Array.from({ length: 11 }, (_, i) => ({
        description:
          i === 10 ? "මුද්‍රණ සේවාව" : "Certificate printing item " + (i + 1),
        quantity: 1,
        unitCents: 15000,
      })),
    };
    const bytes = await art.businessPdf(d, s.profile);
    files.downloadFile(
      new Blob([bytes], { type: "application/pdf" }),
      "multi-page.pdf",
    );
  });
  await (await multiple).saveAs("artifacts/qa-multipage-sinhala.pdf");
  assert.equal(
    (
      await PDFDocument.load(readFileSync("artifacts/qa-multipage-sinhala.pdf"))
    ).getPageCount(),
    2,
  );
  await download(page, "Export branded PDF", "artifacts/qa-quotation.pdf");
  assert.equal(
    (
      await PDFDocument.load(readFileSync("artifacts/qa-quotation.pdf"))
    ).getPageCount(),
    1,
  );
  await page
    .getByRole("button", { name: "Convert to invoice", exact: true })
    .click();
  await page
    .getByRole("img", { name: "Invoice preview", exact: true })
    .waitFor();
  await page.getByLabel("Invoice payment amount", { exact: true }).fill("500");
  await page
    .getByRole("button", { name: "Record payment", exact: true })
    .click();
  await page.waitForFunction(async () => {
    const m = await import("/src/features/business/storage.ts");
    const s = await m.readBusiness();
    return s.documents[0].payments.length === 1;
  });
  state = await read();
  assert.equal(state.documents[0].payments[0].cents, 50000);
  await page
    .getByLabel("Invoice payment amount", { exact: true })
    .fill("999999");
  await page
    .getByRole("button", { name: "Record payment", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Payment exceeds" })
    .waitFor();
  assert.equal((await read()).documents[0].payments.length, 1);
  await page.screenshot({
    path: "artifacts/business-invoice-workspace.png",
    fullPage: true,
  });
  await page.goto(base + "/#cheques");
  await page
    .getByLabel("Bank template", { exact: true })
    .selectOption("Sampath Bank");
  await page.getByLabel("Cheque payee", { exact: true }).fill("QA Payee");
  await page.getByLabel("Cheque amount", { exact: true }).fill("12500.50");
  await page
    .getByLabel("Register cheque number", { exact: true })
    .fill("000123");
  await page
    .getByLabel("Register account label", { exact: true })
    .fill("QA Current");
  await page.getByLabel("Cheque operator", { exact: true }).fill("QA Operator");
  await page
    .getByRole("button", { name: "Save payee favourite", exact: true })
    .click();
  await page.getByLabel("Alignment verified", { exact: true }).check();
  await page
    .getByRole("button", { name: "Preview before printing", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm cheque preview", exact: true })
    .click();
  await download(
    page,
    "Export cheque overlay",
    "artifacts/qa-register-cheque.pdf",
  );
  await page
    .getByRole("button", { name: "Export cheque overlay", exact: true })
    .click();
  await page.getByText(/Duplicate cheque number: enter a reason/).waitFor();
  assert.equal((await read()).cheques[0].events.length, 1);
  await page
    .getByLabel("Cheque reprint reason", { exact: true })
    .fill("Printer feed jam; prepare replacement copy");
  await download(
    page,
    "Export cheque overlay",
    "artifacts/qa-register-cheque-reprint.pdf",
  );
  state = await read();
  assert.equal(state.cheques.length, 1);
  assert.equal(state.cheques[0].events.length, 2);
  assert.deepEqual(state.payees, ["QA Payee"]);
  await page.goto(base + "/#cheque-register");
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page
    .getByLabel("Register status operator", { exact: true })
    .fill("QA Operator");
  await page
    .getByLabel("Register status reason", { exact: true })
    .fill("Handed to payee");
  await page
    .getByRole("button", { name: "Confirm cheque issued", exact: true })
    .click();
  await page.waitForFunction(async () => {
    const m = await import("/src/features/business/storage.ts");
    return (await m.readBusiness()).cheques[0].status === "Issued";
  });
  await page
    .getByLabel("Register status reason", { exact: true })
    .fill("Payee returned the original leaf; cancelled");
  await page
    .getByRole("button", { name: "Cancel cheque number", exact: true })
    .click();
  await page.waitForFunction(async () => {
    const m = await import("/src/features/business/storage.ts");
    return (await m.readBusiness()).cheques[0].status === "Cancelled";
  });
  await page.screenshot({
    path: "artifacts/cheque-register-history.png",
    fullPage: true,
  });
  await page.evaluate(async () => {
    const m = await import("/src/features/design/model.ts"),
      store = await import("/src/features/design/storage.ts"),
      cert = await import("/src/features/certificates/model.ts");
    const d = m.blank("promotion");
    d.name = "QA portable design";
    await store.saveProject(d);
    localStorage.setItem(
      "printflow-certificates-v1",
      JSON.stringify([
        {
          id: "qa-cert",
          templateId: cert.templates[0].id,
          fields: cert.initialFields(cert.templates[0]),
          savedAt: new Date().toISOString(),
        },
      ]),
    );
  });
  await page.goto(base + "/#backup");
  await download(
    page,
    "Download workspace backup",
    "artifacts/qa-workspace-backup.json",
  );
  const backup = JSON.parse(
    readFileSync("artifacts/qa-workspace-backup.json", "utf8"),
  );
  assert.equal(backup.payload.designs.length, 1);
  assert.equal(backup.payload.business.documents.length, 2);
  assert.equal(backup.payload.business.cheques[0].events.length, 4);
  const target = await browser.newContext({
      viewport: { width: 1600, height: 1100 },
    }),
    p = await target.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(base + "/#backup");
  const corrupt = structuredClone(backup);
  corrupt.payload.business.payees.push("Changed");
  writeFileSync("artifacts/qa-corrupt-backup.json", JSON.stringify(corrupt));
  await p
    .getByLabel("Workspace backup file", { exact: true })
    .setInputFiles("artifacts/qa-corrupt-backup.json");
  await p
    .getByRole("alert")
    .filter({ hasText: /checksum mismatch/ })
    .waitFor();
  await p
    .getByLabel("Workspace backup file", { exact: true })
    .setInputFiles("artifacts/qa-workspace-backup.json");
  await p.getByText(/Checksum verified/).waitFor();
  assert(
    await p
      .getByRole("button", { name: "2. Restore reviewed backup", exact: true })
      .isDisabled(),
  );
  await download(
    p,
    "1. Download a recovery copy first",
    "artifacts/qa-pre-restore-recovery.json",
  );
  await p.getByLabel("Confirm recovery backup saved", { exact: true }).check();
  await p.evaluate(() => {
    const original = Storage.prototype.setItem;
    let fail = true;
    Storage.prototype.setItem = function (key, value) {
      if (fail && key === "printflow-certificates-v1") {
        fail = false;
        throw Error("QA simulated storage quota failure");
      }
      return original.call(this, key, value);
    };
  });
  await p
    .getByRole("button", { name: "2. Restore reviewed backup", exact: true })
    .click();
  await p
    .getByRole("alert")
    .filter({ hasText: "QA simulated storage quota failure" })
    .waitFor();
  const rolledBack = await p.evaluate(async () => {
    const d = await import("/src/features/design/storage.ts"),
      b = await import("/src/features/business/storage.ts");
    return {
      projects: await d.loadProjects(),
      business: await b.readBusiness(),
    };
  });
  assert.equal(rolledBack.projects.length, 0);
  assert.equal(rolledBack.business.documents.length, 0);
  await p
    .getByRole("button", { name: "2. Restore reviewed backup", exact: true })
    .click();
  await p.getByText(/Restore complete:/).waitFor();
  const restored = await p.evaluate(async () => {
    const b = await import("/src/features/business/storage.ts"),
      d = await import("/src/features/design/storage.ts");
    return {
      business: await b.readBusiness(),
      projects: await d.loadProjects(),
      certs: JSON.parse(localStorage.getItem("printflow-certificates-v1")),
    };
  });
  assert.equal(restored.business.documents.length, 2);
  assert.equal(restored.business.cheques[0].status, "Cancelled");
  assert.equal(restored.business.cheques[0].events.length, 4);
  assert.equal(restored.projects[0].name, "QA portable design");
  assert.equal(restored.certs.length, 1);
  await p.screenshot({
    path: "artifacts/backup-restore-centre.png",
    fullPage: true,
  });
  await p.reload();
  await p
    .getByLabel("Workspace backup file", { exact: true })
    .setInputFiles("artifacts/qa-workspace-backup.json");
  await p.getByText(/Checksum verified/).waitFor();
  await download(
    p,
    "1. Download a recovery copy first",
    "artifacts/qa-second-recovery.json",
  );
  await p.getByLabel("Confirm recovery backup saved", { exact: true }).check();
  await p
    .getByRole("button", { name: "2. Restore reviewed backup", exact: true })
    .click();
  await p.getByText(/Restore complete:/).waitFor();
  const count = await p.evaluate(async () => {
    const m = await import("/src/features/business/storage.ts");
    return (await m.readBusiness()).documents.length;
  });
  assert.equal(count, 2);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: costing -> quotation PDF -> invoice/payment; overpayment rejection; cheque duplicate reason/history/status/favourites; checksummed backup and fresh-browser restore with conflict preservation. No physical print jobs.",
  );
  await target.close();
} finally {
  await source.close();
  await browser.close();
}
