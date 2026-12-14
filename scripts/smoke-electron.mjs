import { _electron as electron } from "@playwright/test";
import { resolve } from "node:path";
import { readFileSync, rmSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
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
  await page.locator('[data-fonts-ready="true"]').waitFor();
  await page
    .getByRole("button", {
      name: "Use Siyapatha · සියපත template",
      exact: true,
    })
    .click();
  for (const [label, value] of [
    ["සහතිකලාභියාගේ නම", "නදීෂා පෙරේරා"],
    ["ආයතනයේ / පාසලේ නම", "සියපත අධ්‍යාපන ආයතනය"],
    ["පාඨමාලාව / ජයග්‍රහණය", "නායකත්ව පුහුණුව"],
    ["අත්සන්කරුගේ නම", "කමල් පෙරේරා"],
  ])
    await page.getByRole("textbox", { name: label, exact: true }).fill(value);
  await page.getByRole("button", { name: "සැලසුම", exact: true }).click();
  const signaturePhoto = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 650;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 800, 200);
    g.addColorStop(0, "#eeeadd");
    g.addColorStop(1, "#8b8b80");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 800, 650);
    ctx.strokeStyle = "#17275e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(160, 380);
    ctx.bezierCurveTo(260, 220, 330, 470, 610, 320);
    ctx.stroke();
    return c.toDataURL("image/jpeg", 0.95).split(",")[1];
  });
  await page
    .getByLabel("Upload primary signature")
    .setInputFiles(
      process.env.PRINTFLOW_SIGNATURE_PHOTO || {
        name: "signature-photo.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from(signaturePhoto, "base64"),
      },
    );
  await page.getByAltText("Primary signature image", { exact: true }).waitFor();
  if (
    !(
      await page
        .getByAltText("Primary signature image", { exact: true })
        .getAttribute("src")
    ).startsWith("data:image/png;")
  )
    throw new Error("Native photo signature was not normalized to PNG");
  const downloaded = app.evaluate(
    ({ session, app }) =>
      new Promise((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(new Error("Desktop PDF download timed out")),
          20000,
        );
        session.defaultSession.once("will-download", (_event, item) => {
          const file = app.getPath("userData") + "/certificate-smoke.pdf";
          item.setSavePath(file);
          item.once("done", (_event, state) => {
            clearTimeout(timeout);
            if (state === "completed") resolve(file);
            else reject(new Error("Desktop PDF download failed: " + state));
          });
        });
      }),
  );
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  const pdf = await PDFDocument.load(readFileSync(await downloaded));
  if (
    pdf.getPageCount() !== 1 ||
    Math.abs(pdf.getPage(0).getWidth() - 595.2756) > 0.01
  )
    throw new Error("Desktop Sinhala PDF has wrong size");
  console.log(
    "PASS: Electron isolation/SQLite IPC, local photo-to-transparent-PNG extraction, bundled fonts and Sinhala portrait PDF export into the isolated temporary test directory.",
  );
} finally {
  await app.close();
  if (directory) rmSync(directory, { recursive: true, force: true });
}
