import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
mkdirSync("artifacts", { recursive: true });
try {
  await page.goto("http://127.0.0.1:5174/#dashboard");
  await page.locator(".dashboard-spotlight").waitFor();
  await page.getByLabel("Appearance settings", { exact: true }).click();
  await page.getByLabel("Emerald theme", { exact: true }).click();
  assert.equal(
    await page.evaluate(() => document.documentElement.dataset.palette),
    "emerald",
  );
  await page
    .getByRole("button", { name: "Switch to dark mode", exact: true })
    .click();
  assert(
    await page.locator("html").evaluate((n) => n.classList.contains("dark")),
  );
  await page.getByLabel("Appearance settings", { exact: true }).click();
  await page.screenshot({
    path: "artifacts/dashboard-emerald-dark.png",
    fullPage: true,
  });
  await page.reload();
  assert.equal(
    await page.evaluate(() => document.documentElement.dataset.palette),
    "emerald",
  );
  await page.getByLabel("Appearance settings", { exact: true }).click();
  await page
    .getByRole("button", { name: "Switch to light mode", exact: true })
    .click();
  await page.getByLabel("Ocean theme", { exact: true }).click();
  await page.getByLabel("Interface animations", { exact: true }).uncheck();
  await page.getByLabel("Appearance settings", { exact: true }).click();
  assert.equal(
    await page
      .locator(".dashboard-spotlight")
      .evaluate((n) => getComputedStyle(n).animationName),
    "none",
  );
  await page.screenshot({
    path: "artifacts/dashboard-ocean.png",
    fullPage: true,
  });
  await page.goto("http://127.0.0.1:5174/#cheques");
  await page
    .getByRole("button", { name: "Printer & alignment settings", exact: true })
    .click();
  await page.getByLabel("Shift right · mm", { exact: true }).fill("1.5");
  await page
    .getByText("Scan-based auto-align · local & private", { exact: true })
    .click();
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1000;
    c.height = 500;
    const x = c.getContext("2d");
    x.fillStyle = "white";
    x.fillRect(0, 0, 1000, 500);
    x.fillStyle = "#282828";
    for (const y of [145, 210, 245]) x.fillRect(45, y, 585, 2);
    for (const y of [35, 70]) x.fillRect(660, y, 321, 2);
    for (let a = 660; a <= 980; a += 40) x.fillRect(a, 35, 2, 36);
    return c.toDataURL().split(",")[1];
  });
  await page
    .getByLabel("Auto-align cheque scan", { exact: true })
    .setInputFiles({
      name: "synthetic-blank-cheque.png",
      mimeType: "image/png",
      buffer: Buffer.from(data, "base64"),
    });
  await page
    .getByRole("button", { name: "Detect field positions", exact: true })
    .click();
  await page
    .getByRole("img", { name: "Suggested scan alignment", exact: true })
    .waitFor();
  assert.match(
    await page
      .getByRole("img", { name: "Suggested scan alignment", exact: true })
      .textContent(),
    /DATE/,
  );
  assert(
    await page
      .getByRole("button", {
        name: "Apply reviewed scan alignment",
        exact: true,
      })
      .isDisabled(),
  );
  await page
    .getByLabel("I checked the highlighted fields against this scan", {
      exact: true,
    })
    .check();
  await page
    .getByRole("button", { name: "Apply reviewed scan alignment", exact: true })
    .click();
  assert.equal(
    await page.getByLabel("Shift right · mm", { exact: true }).inputValue(),
    "1.5",
  );
  await page
    .getByLabel("Cheque payee", { exact: true })
    .fill("Local Test Payee");
  await page.getByLabel("Cheque amount", { exact: true }).fill("12500.50");
  await page.waitForFunction(() => !document.querySelector("[role=alert]"));
  const pending = page.waitForEvent("download");
  await page.getByText("Cheque size & layout backup", { exact: true }).click();
  await page
    .getByRole("button", { name: "Export layout JSON", exact: true })
    .click();
  const profile = JSON.parse(
    readFileSync(await (await pending).path(), "utf8"),
  );
  assert.equal(profile.offsetX, 1.5);
  assert(profile.fields.payee.y < 26);
  assert(profile.dateSpacing > 6.5);
  const pdfDownload=page.waitForEvent("download");
  await page.getByRole("button",{name:"Alignment test PDF",exact:true}).click();
  await (await pdfDownload).saveAs("artifacts/scan-aligned-test.pdf");
  await page.screenshot({
    path: "artifacts/cheque-scan-auto-align.png",
    fullPage: true,
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByLabel("Appearance settings", { exact: true }).click();
  await page.getByLabel("Interface animations", { exact: true }).check();
  await page.getByLabel("Appearance settings", { exact: true }).click();
  await page.goto("http://127.0.0.1:5174/#dashboard");
  assert.equal(
    await page
      .locator(".dashboard-spotlight")
      .evaluate((n) => getComputedStyle(n).animationName),
    "none",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
    "Mobile workspace should not overflow horizontally",
  );
  await page.screenshot({
    path: "artifacts/dashboard-mobile.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: persisted palettes and dark mode, readable defaults, animation opt-out/reduced motion, scan suggestions/review, printer-offset preservation and layout JSON. Synthetic scans only; no physical print jobs.",
  );
} finally {
  await browser.close();
}
