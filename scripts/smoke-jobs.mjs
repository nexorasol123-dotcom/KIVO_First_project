import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
const browser = await chromium.launch({ headless: true, channel: "chrome" }),
  context = await browser.newContext({
    viewport: { width: 1650, height: 1100 },
  }),
  page = await context.newPage();
const base = process.env.PRINTFLOW_TEST_URL || "http://127.0.0.1:5175";
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
mkdirSync("artifacts", { recursive: true });
const state = () =>
  page.evaluate(async () => {
    const m = await import("/src/features/business/storage.ts");
    return m.readBusiness();
  });
async function download(name, file) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name, exact: true }).click();
  const d = await pending;
  await d.saveAs(file);
}
try {
  await page.goto(base + "/#jobs");
  await page
    .getByRole("heading", { name: /Every detail, connected/ })
    .waitFor();
  await page.getByRole("button", { name: "New job", exact: true }).click();
  await page
    .getByLabel("Job title", { exact: true })
    .fill("Wedding thanks cards");
  await page.getByLabel("Job customer", { exact: true }).fill("QA Couple");
  await page.locator(".job-extra-details summary").click();
  await page.getByLabel("Job paper", { exact: true }).fill("300 gsm matte");
  await page.getByLabel("Job size", { exact: true }).fill("A6");
  await page.getByLabel("Job finishing", { exact: true }).fill("Trim");
  await page.getByLabel("Job quantity", { exact: true }).fill("100");
  await page.getByLabel("Job unit price", { exact: true }).fill("50");
  await page.getByLabel("Job operator", { exact: true }).fill("QA Operator");
  await page
    .getByRole("button", { name: "Save job card", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Wedding thanks cards", exact: true })
    .waitFor();
  let s = await state();
  assert.equal(s.jobs.length, 1);
  const id = s.jobs[0].id;
  assert.equal(page.url().split("#")[1], "jobs/" + id);
  await page
    .getByRole("button", { name: "Request approval", exact: true })
    .click();
  await page.waitForFunction(async () => {
    const m = await import("/src/features/business/storage.ts");
    return (await m.readBusiness()).jobs[0].status === "Awaiting approval";
  });
  assert.equal(
    await page
      .getByRole("button", { name: "Mark Printing", exact: true })
      .count(),
    0,
  );
  const image = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 500;
    c.height = 300;
    const x = c.getContext("2d");
    x.fillStyle = "#143e50";
    x.fillRect(0, 0, 500, 300);
    x.fillStyle = "#f9eac3";
    x.font = "32px Arial";
    x.fillText("QA Approved Wedding Proof", 25, 120);
    return c.toDataURL().split(",")[1];
  });
  await page
    .getByLabel("Artwork version label", { exact: true })
    .fill("Customer proof 1");
  await page
    .getByLabel("Upload job artwork", { exact: true })
    .setInputFiles({
      name: "wedding-proof.png",
      mimeType: "image/png",
      buffer: Buffer.from(image, "base64"),
    });
  await page.getByRole("button", { name: /V1 Customer proof 1/ }).click();
  await page
    .getByRole("img", { name: "Artwork version 1", exact: true })
    .waitFor();
  await page
    .getByLabel("Artwork approved by", { exact: true })
    .fill("QA Couple");
  await page
    .getByLabel("Artwork approval note", { exact: true })
    .fill("Customer confirmed proof 1");
  await page.getByLabel("Confirm artwork reviewed", { exact: true }).check();
  await page
    .getByRole("button", { name: "Lock approved version", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Download locked artwork", exact: true })
    .waitFor();
  s = await state();
  const locked = s.jobs[0].artworks[0].dataUrl;
  assert.equal(s.jobs[0].approval.approvedBy, "QA Couple");
  assert.equal(
    await page.getByLabel("Upload job artwork", { exact: true }).count(),
    0,
  );
  await download(
    "Download locked artwork",
    "artifacts/job-approved-artwork.png",
  );
  assert.equal(
    readFileSync("artifacts/job-approved-artwork.png").toString("base64"),
    image,
  );
  await download("Download QR PNG", "artifacts/job-envelope-qr.png");
  await download("Download QR label PDF", "artifacts/job-envelope-label.pdf");
  const label = await PDFDocument.load(
    readFileSync("artifacts/job-envelope-label.pdf"),
  );
  assert.equal(label.getPageCount(), 1);
  assert(Math.abs(label.getPage(0).getWidth() - 283.4646) < 0.001);
  await page
    .getByLabel("Scan job code", { exact: true })
    .fill("https://example.com/unknown");
  await page.getByRole("button", { name: "Open job", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: /Job not found/ })
    .waitFor();
  assert(page.url().startsWith(base));
  await page.goto(base + "/#jobs");
  await page
    .getByLabel("Scan job QR photo", { exact: true })
    .setInputFiles("artifacts/job-envelope-qr.png");
  await page
    .getByRole("heading", { name: "Wedding thanks cards", exact: true })
    .waitFor();
  assert(page.url().endsWith("#jobs/" + id));
  await page.reload();
  await page
    .getByRole("button", { name: "Download locked artwork", exact: true })
    .waitFor();
  await page
    .getByLabel("Artwork operator", { exact: true })
    .fill("QA Operator");
  await page
    .getByRole("button", { name: "Mark Printing", exact: true })
    .click();
  await page.getByRole("button", { name: "Mark Ready", exact: true }).waitFor();
  await page.screenshot({
    path: "artifacts/job-workspace-approved.png",
    fullPage: true,
  });
  await page
    .getByLabel("Job change reason", { exact: true })
    .fill("Client requested final revision");
  await page
    .getByRole("button", { name: "Unlock & require reapproval", exact: true })
    .click();
  await page.getByLabel("Upload job artwork", { exact: true }).waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Mark Ready", exact: true }).count(),
    0,
  );
  s = await state();
  assert.equal(s.jobs[0].artworks[0].dataUrl, locked);
  assert.equal(s.jobs[0].approval, null);
  await page.getByRole("button", { name: /V1 Customer proof 1/ }).click();
  await page
    .getByLabel("Artwork approved by", { exact: true })
    .fill("QA Couple");
  await page.getByLabel("Confirm artwork reviewed", { exact: true }).check();
  await page
    .getByRole("button", { name: "Lock approved version", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Repeat order → new quotation", exact: true })
    .click();
  await page
    .getByRole("img", { name: "Quotation preview", exact: true })
    .waitFor();
  s = await state();
  assert.equal(s.documents.length, 1);
  assert.equal(s.documents[0].sourceJob, id);
  assert.equal(s.documents[0].jobSpecs.paper, "300 gsm matte");
  assert.equal(s.documents[0].payments.length, 0);
  assert.equal(
    await page.getByLabel("Document customer", { exact: true }).inputValue(),
    "QA Couple",
  );
  await page
    .getByRole("button", { name: "Create job from this document", exact: true })
    .click();
  await page.locator(".job-extra-details summary").click();
  await page.getByLabel("Job paper", { exact: true }).waitFor();
  assert.equal(
    await page.getByLabel("Job paper", { exact: true }).inputValue(),
    "300 gsm matte",
  );
  // Add deadline fixtures explicitly, preserving real workspace semantics (test context only).
  await page.evaluate(async () => {
    const m = await import("/src/features/business/storage.ts"),
      clock = await import("/src/features/jobs/jobClock.ts");
    const now = clock.jobToday(),
      d = new Date(now + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() - 1);
    await m.businessCommand({
      op: "saveJob",
      payload: {
        title: "Overdue test cards",
        customer: "QA",
        contact: "",
        dueDate: d.toISOString().slice(0, 10),
        specs: { paper: "", size: "", finishing: "", notes: "" },
        lines: [{ description: "Cards", quantity: 10, unitCents: 100 }],
        discountCents: 0,
        operator: "QA",
      },
    });
  });
  await page.goto(base + "/#dashboard");
  await page.locator(".job-deadline-dashboard").waitFor();
  assert.match(
    await page.locator(".job-deadline-dashboard").textContent(),
    /Overdue test cards/,
  );
  await page.screenshot({
    path: "artifacts/dashboard-job-deadlines.png",
    fullPage: true,
  });
  const backup = await page.evaluate(async () => {
    const b = await import("/src/features/business/backup.ts");
    return b.captureBackup();
  });
  assert.equal(backup.payload.business.jobs.length, 2);
  assert(backup.payload.business.jobs.some((j) => j.approval));
  const target = await browser.newContext();
  const p = await target.newPage();
  await p.goto(base + "/#backup");
  const summary = await p.evaluate(async (incoming) => {
    const b = await import("/src/features/business/backup.ts"),
      s = await import("/src/features/business/storage.ts");
    const recovery = await b.captureBackup();
    await b.restoreBackup(incoming, recovery.checksum, false);
    const state = await s.readBusiness();
    return state.jobs;
  }, backup);
  assert.equal(summary.length, 2);
  assert.equal(summary.find((j) => j.id === id).artworks[0].dataUrl, locked);
  assert(summary.find((j) => j.id === id).approval);
  await p.goto(base + "/#jobs/" + id);
  await p
    .getByRole("button", { name: "Download locked artwork", exact: true })
    .waitFor();
  await target.close();
  await page.goto(base + "/#jobs/" + id);
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("heading", { name: "Wedding thanks cards", exact: true })
    .waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "Job workspace mobile overflow",
  );
  await page.screenshot({
    path: "artifacts/job-workspace-mobile.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: job create/specs, version lock/unlock and production guards, approved artifact bytes, actual QR PNG image scan/local route, exact-size label PDF, deadline dashboard, repeat quotation, full job backup/restore and mobile. No physical printing.",
  );
} finally {
  await context.close();
  await browser.close();
}
