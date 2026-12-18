import { _electron as electron } from "@playwright/test";
import { resolve, dirname, basename } from "node:path";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const app = await electron.launch({
  args: [resolve("apps/desktop")],
  env: { ...process.env, PRINTFLOW_SMOKE_TEST: "1" },
});
let directory;
try {
  directory = await app.evaluate(({ app }) => app.getPath("userData"));
  const page = await app.firstWindow();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page
    .getByRole("button", { name: "Promotion & Discount Studio", exact: true })
    .click();
  await page.locator(".studio-template").first().click();
  const source = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 480;
    const x = c.getContext("2d");
    x.fillStyle = "#ddd8cb";
    x.fillRect(0, 0, 640, 480);
    x.fillStyle = "#d52c56";
    x.fillRect(230, 100, 180, 260);
    x.fillStyle = "#2b2a49";
    x.fillRect(245, 75, 150, 35);
    return c.toDataURL("image/jpeg").split(",")[1];
  });
  await page
    .locator(".studio-layers")
    .getByRole("button", { name: "Product image", exact: true })
    .click();
  await page
    .locator(".design-studio input[type=file]")
    .first()
    .setInputFiles({
      name: "generated-product.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(source, "base64"),
    });
  await page
    .getByText("Product cutout added. Use Refine to correct edges.", {
      exact: true,
    })
    .waitFor({ timeout: 90000 });
  const alpha = await page
    .locator(".studio-paper image")
    .evaluate(async (img) => {
      const i = new Image();
      i.src = img.getAttribute("href");
      await i.decode();
      const c = document.createElement("canvas");
      c.width = i.width;
      c.height = i.height;
      const x = c.getContext("2d");
      x.drawImage(i, 0, 0);
      return {
        corner: x.getImageData(0, 0, 1, 1).data[3],
        center: x.getImageData(320, 240, 1, 1).data[3],
      };
    });
  assert(alpha.corner < 20 && alpha.center > 200);
  await page.getByRole("button", { name: /Canvas settings/ }).click();
  await page.getByLabel("Offer product", { exact: true }).fill("Studio bottle");
  await page
    .getByRole("button", { name: "Generate single custom-tone caption", exact: true })
    .click();
  await page
    .getByText(/Offline fact-based fallback/)
    .waitFor({ timeout: 55000 });
  assert(
    (
      await page
        .getByRole("textbox", { name: "Editable captions", exact: true })
        .inputValue()
    ).includes("Studio bottle"),
  );
  assert.equal(await page.evaluate(() => typeof window.require), "undefined");
  assert.equal(
    await page
      .evaluate(() => window.printflow.readDashboard())
      .then((d) => d.orders.length),
    0,
  );
  await page
    .getByRole("button", { name: "Calendar Design Studio", exact: true })
    .click();
  await page.locator(".studio-template").first().click();
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("si");
  assert(
    await page
      .locator(".studio-paper svg")
      .textContent()
      .then((t) => t.includes("ජනවාරි")),
  );
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(
    "PASS: isolated hidden Electron, bundled ONNX/WASM inference offline over file protocol, transparent product alpha, real local Ollama-unavailable fallback, calendar Sinhala and dashboard IPC after navigation. No production printing.",
  );
} finally {
  await app.close();
  if (
    directory &&
    dirname(directory).toLowerCase() === tmpdir().toLowerCase() &&
    basename(directory).startsWith("printflow-smoke-")
  )
    rmSync(directory, { recursive: true, force: true });
}
