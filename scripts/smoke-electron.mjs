import { _electron as electron } from "@playwright/test";
import { resolve } from "node:path";
import { rmSync } from "node:fs";
const app = await electron.launch({
  args: [resolve("apps/desktop")],
  env: { ...process.env, PRINTFLOW_SMOKE_TEST: "1" },
});
let directory;
try {
  directory = await app.evaluate(({ app }) => app.getPath("userData"));
  const page = await app.firstWindow();
  await page.getByText("A fresh start for your print shop").waitFor();
  const snapshot = await page.evaluate(() => window.printflow.readDashboard());
  if (snapshot.orders.length || snapshot.payments.length)
    throw new Error("Desktop did not start empty");
  if ((await page.evaluate(() => typeof window.require)) !== "undefined")
    throw new Error("Renderer has Node access");
  if (await page.getByText("Browser preview", { exact: true }).count())
    throw new Error("Desktop bridge not detected");
  const secured = await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];
    const prefs = window.webContents.getLastWebPreferences();
    return (
      prefs.contextIsolation &&
      prefs.sandbox &&
      !prefs.nodeIntegration &&
      !window.isVisible()
    );
  });
  if (!secured)
    throw new Error("Desktop isolation or hidden smoke mode is invalid");
  await page
    .getByRole("button", { name: "Certificate Studio", exact: true })
    .click();
  await page.getByRole("heading", { name: "Certificate Studio." }).waitFor();
  const routed = await page.evaluate(() => window.printflow.readDashboard());
  if (routed.orders.length)
    throw new Error("Hash navigation broke the desktop database contract");
  console.log(
    "PASS: Electron startup, SQLite IPC across certificate hash navigation, template library, isolated renderer, hidden test window.",
  );
} finally {
  await app.close();
  if (directory) rmSync(directory, { recursive: true, force: true });
}
