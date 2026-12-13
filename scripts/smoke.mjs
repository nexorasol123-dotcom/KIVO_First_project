import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PRINTFLOW_BROWSER
    ? { executablePath: process.env.PRINTFLOW_BROWSER }
    : {}),
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
try {
  await page.goto("http://127.0.0.1:5173");
  await page.getByText("A fresh start for your print shop").waitFor();
  await page.getByRole("button", { name: "Explore demo data" }).click();
  await page.getByRole("button", { name: "PF-1024", exact: true }).waitFor();
  await page.getByRole("button", { name: "PF-1024", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Needs approval", exact: true })
    .click();
  if ((await page.locator("tbody tr").count()) !== 3)
    throw new Error("Approval filter failed");
  await page
    .getByRole("combobox", { name: "Filter order date" })
    .selectOption("today");
  if ((await page.locator("tbody tr").count()) > 3)
    throw new Error("Date filter failed");
  await page
    .getByRole("combobox", { name: "Filter order date" })
    .selectOption("all");
  await page.getByRole("button", { name: "All orders", exact: true }).click();
  await page.getByRole("button", { name: "Use dark theme" }).click();
  if (
    !(await page
      .locator("html")
      .evaluate((el) => el.classList.contains("dark")))
  )
    throw new Error("Theme did not change");
  await page.getByRole("button", { name: "Use light theme" }).click();
  await page
    .getByRole("textbox", { name: "Search orders and customers" })
    .fill("no-match");
  await page.getByText("No matching orders").waitFor();
  await page
    .getByRole("textbox", { name: "Search orders and customers" })
    .fill("");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  if (!(await download).suggestedFilename().endsWith(".csv"))
    throw new Error("CSV export failed");
  await page.getByRole("button", { name: "Dismiss notification" }).click();
  mkdirSync("artifacts", { recursive: true });
  await page.screenshot({ path: "artifacts/dashboard.png", fullPage: true });
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  if (
    !(await page
      .locator(".app")
      .evaluate((el) => el.classList.contains("is-collapsed")))
  )
    throw new Error("Sidebar did not collapse");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/dashboard-mobile.png",
    fullPage: true,
  });
  if (
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  )
    throw new Error("Page overflows mobile viewport");
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(
    "PASS: empty state, demo data, order dialog, status/date filters, theme, search, CSV export, sidebar, mobile layout, no browser errors.",
  );
} finally {
  await browser.close();
}
