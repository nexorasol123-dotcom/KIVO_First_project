import { _electron as electron, chromium } from "@playwright/test";
import { resolve, basename, dirname, extname, sep } from "node:path";
import { readFile, rm, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const browserMode = process.argv.includes("--browser");
let app;
let browser;
let database;
let directory;
try {
  let page;
  if (browserMode) {
    const require = createRequire(import.meta.url);
    directory = await mkdtemp(resolve(tmpdir(), "printflow-pos-browser-"));
    database = await require("../apps/desktop/electron/database.cjs").openDatabase(directory);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    page = await browser.newPage();
    const actions = {
      readDashboard: () => database.read(),
      readPos: () => database.pos.read(),
      savePosProduct: request => database.pos.saveProduct(request),
      adjustPosStock: request => database.pos.adjustStock(request),
      checkoutPos: request => database.pos.checkout(request),
    };
    for (const [name, action] of Object.entries(actions)) await page.exposeFunction(name, action);
    await page.addInitScript(names => {
      window.printflow = Object.fromEntries(names.map(name => [name, window[name]]));
    }, Object.keys(actions));
    const root = resolve("apps/desktop/dist");
    const contentTypes = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".ttf": "font/ttf", ".svg": "image/svg+xml" };
    await page.route("http://localhost:4173/**", async route => {
      const name = new URL(route.request().url()).pathname.slice(1) || "index.html";
      const file = resolve(root, name);
      if (!file.startsWith(root + sep)) return route.abort();
      await route.fulfill({ path: file, contentType: contentTypes[extname(file)] || "application/octet-stream" });
    });
    await page.goto("http://localhost:4173/");
  } else {
    app = await electron.launch({
      args: [resolve("apps/desktop")],
      env: { ...process.env, PRINTFLOW_SMOKE_TEST: "1" },
    });
    directory = await app.evaluate(({ app }) => app.getPath("userData"));
    page = await app.firstWindow();
  }
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.getByRole("button", { name: "Point of Sale", exact: true }).click();
  await page.getByRole("button", { name: "Create first product" }).click();
  await page.getByLabel("Product name").fill("Test notebook");
  await page.getByLabel("SKU / barcode").fill("TEST-001");
  await page.getByLabel("Category", { exact: true }).fill("Stationery");
  await page.getByLabel("Selling price (LKR)").fill("125.50");
  await page.getByLabel("Unit cost (LKR)").fill("75.00");
  await page.getByLabel("Track inventory for physical goods").check();
  await page.getByLabel("Opening stock").fill("5");
  await page.getByRole("button", { name: "Save product" }).click();
  await page.getByLabel("Search or scan products").fill("TEST-001");
  await page.getByLabel("Search or scan products").press("Enter");
  await page.getByRole("button", { name: "Increase Test notebook" }).click();
  await page.getByLabel("Discount value").fill("1.00");
  await page.getByLabel("Cash received (LKR)").fill("300");
  if (process.argv.includes("--screenshot")) {
    await page.setViewportSize({ width: 1480, height: 980 });
    await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur(); });
    await page.screenshot({ path: "artifacts/pos-register-smoke.png", fullPage: true });
  }
  await page.getByRole("button", { name: "Complete sale" }).click();
  await page.getByRole("dialog", { name: "Sale receipt" }).waitFor();
  const downloadPromise = browserMode
    ? page.waitForEvent("download").then(async download => {
        assert.equal(download.suggestedFilename(), "POS-000001.pdf");
        return download.path();
      })
    : app.evaluate(({ session, app }) => new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Desktop receipt download timed out")), 20000);
        session.defaultSession.once("will-download", (_event, item) => {
          const file = app.getPath("userData") + "/receipt-smoke.pdf";
          item.setSavePath(file);
          item.once("done", (_event, state) => {
            clearTimeout(timeout);
            if (state === "completed") resolve(file);
            else reject(new Error("Desktop receipt download failed: " + state));
          });
        });
      }));
  await page.getByRole("button", { name: "PDF", exact: true }).click();
  assert.equal((await readFile(await downloadPromise)).subarray(0, 5).toString(), "%PDF-");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  const inventory = await page.evaluate(() => window.printflow.readPos());
  assert.equal(inventory.products[0].stock, 3);
  assert.equal(inventory.sales[0].total, 25000);
  assert.equal(inventory.sales[0].changeDue, 5000);
  await page.getByRole("button", { name: "Reports", exact: true }).last().click();
  await page.getByText("Sales performance", { exact: true }).waitFor();
  const dashboard = await page.evaluate(() => window.printflow.readDashboard());
  assert.equal(dashboard.payments[0].amount, 250);
  assert.equal(dashboard.jobs.length, 0);
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(`PASS (${browserMode ? "browser with SQLite backend" : "Electron"}): POS catalog creation, barcode checkout, cash and discount, stock, receipt PDF, reporting and dashboard integration.`);
} finally {
  await app?.close();
  await browser?.close();
  database?.close();
  if (directory && dirname(resolve(directory)) === resolve(tmpdir()) && /^printflow-(smoke-\d+|pos-browser-[\w-]+)$/.test(basename(directory))) {
    await rm(directory, { recursive: true, force: true });
  }
}
