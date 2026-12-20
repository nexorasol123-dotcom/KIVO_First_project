import { _electron as electron } from "@playwright/test";
import { resolve, basename, sep } from "node:path";
import { tmpdir } from "node:os";
import { rmSync } from "node:fs";
import assert from "node:assert/strict";
const app = await electron.launch({
  args: [resolve("apps/desktop")],
  env: { ...process.env, PRINTFLOW_SMOKE_TEST: "1" },
});
let directory;
try {
  directory = await app.evaluate(({ app }) => app.getPath("userData"));
  const page = await app.firstWindow();
  await page.waitForFunction(
    () => typeof window.printflow?.readBusiness === "function",
  );
  assert.equal(await page.evaluate(() => typeof window.require), "undefined");
  const start = await page.evaluate(() => window.printflow.readBusiness());
  assert.equal(start.documents.length, 0);
  await page.evaluate(() =>
    window.printflow.businessCommand({
      op: "profile",
      payload: {
        studio: "Desktop QA Studio",
        address: "Colombo",
        phone: "0770000000",
        email: "",
        operator: "Desktop QA",
      },
    }),
  );
  await page.evaluate(() => {
    location.hash = "#business";
  });
  await page.getByRole("heading", { name: /Price with confidence/ }).waitFor();
  const state = await page.evaluate(() => window.printflow.readBusiness());
  assert.equal(state.profile.studio, "Desktop QA Studio");
  const unchanged = state.revision;
  await assert.rejects(() =>
    page.evaluate(() =>
      window.printflow.businessCommand({
        op: "saveDocument",
        payload: { type: "Invoice", customer: "" },
      }),
    ),
  );
  assert.equal(
    (await page.evaluate(() => window.printflow.readBusiness())).revision,
    unchanged,
  );
  await page.reload();
  assert.equal(
    (await page.evaluate(() => window.printflow.readBusiness())).profile.studio,
    "Desktop QA Studio",
  );
  const dashboard = await page.evaluate(() => window.printflow.readDashboard());
  assert.equal(dashboard.orders.length, 0);
  const jobId = await page.evaluate(async () => {
    let s = await window.printflow.businessCommand({
      op: "saveJob",
      payload: {
        title: "Desktop QA job",
        customer: "QA Customer",
        contact: "",
        dueDate: "2026-12-19",
        specs: { paper: "300 gsm", size: "A6", finishing: "Trim", notes: "" },
        lines: [{ description: "Cards", quantity: 100, unitCents: 5000 }],
        discountCents: 0,
        operator: "QA Operator",
      },
    });
    const id = s.jobs[0].id;
    s = await window.printflow.businessCommand({
      op: "addJobArtwork",
      payload: {
        id,
        operator: "QA Operator",
        label: "Approved proof",
        filename: "proof.pdf",
        mime: "application/pdf",
        dataUrl: "data:application/pdf;base64,JVBERi0xLjcK",
      },
    });
    await window.printflow.businessCommand({
      op: "approveJobArtwork",
      payload: {
        id,
        versionId: s.jobs[0].artworks[0].id,
        approvedBy: "QA Customer",
        operator: "QA Operator",
      },
    });
    return id;
  });
  await page.evaluate((id) => {
    location.hash = "#jobs/" + id;
  }, jobId);
  await page
    .getByRole("heading", { name: "Desktop QA job", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Download locked artwork", exact: true })
    .waitFor();
  await page.reload();
  await page
    .getByRole("button", { name: "Download locked artwork", exact: true })
    .waitFor();
  const lockedJob = await page.evaluate(() => window.printflow.readBusiness());
  assert.equal(lockedJob.jobs[0].approval.approvedBy, "QA Customer");
  console.log(
    "PASS: real Electron business bridge, durable reload, invalid-command rejection, hash routing, unchanged legacy dashboard and renderer isolation. No printing.",
  );
} finally {
  await app.close();
  if (directory) {
    const absolute = resolve(directory),
      root = resolve(tmpdir()) + sep;
    if (
      !absolute.startsWith(root) ||
      !basename(absolute).startsWith("printflow-smoke-")
    )
      throw Error("Unexpected smoke data path");
    rmSync(absolute, { recursive: true, force: true });
  }
}
