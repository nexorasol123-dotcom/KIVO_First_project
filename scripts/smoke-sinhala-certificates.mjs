import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { mkdirSync, readFileSync } from "node:fs";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PRINTFLOW_BROWSER
    ? { executablePath: process.env.PRINTFLOW_BROWSER }
    : {}),
});
const page = await browser.newPage({ viewport: { width: 1480, height: 1080 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("dialog", (d) => d.accept());
mkdirSync("artifacts", { recursive: true });
async function downloadPdf(button, path, pages, portrait) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: button, exact: true }).click();
  await (await pending).saveAs(path);
  const pdf = await PDFDocument.load(readFileSync(path));
  if (
    pdf.getPageCount() !== pages ||
    Math.abs(pdf.getPage(0).getWidth() - (portrait ? 595.2756 : 841.8898)) >
      0.01
  )
    throw new Error("Wrong PDF page count/orientation");
}
try {
  await page.goto("http://127.0.0.1:5173/#certificates");
  await page.locator('[data-fonts-ready="true"]').waitFor();
  await page.screenshot({
    path: "artifacts/premium-template-library.png",
    fullPage: true,
  });
  for (const name of [
    "Onyx Prestige",
    "Royal Azure",
    "Crimson Laureate",
    "The Chancellor",
  ]) {
    await page
      .getByRole("button", { name: `Use ${name} template`, exact: true })
      .click();
    for (const [label, value] of [
      ["Recipient name", "Alexandra Morgan"],
      ["Institution / organization", "YOUR INSTITUTION"],
      ["Course / achievement", "Leadership & Creative Excellence"],
      ["Signatory name", "Emma Williams"],
    ])
      await page.getByRole("textbox", { name: label, exact: true }).fill(value);
    await page
      .locator(".certificate-canvas svg")
      .screenshot({
        path: `artifacts/premium-${name.toLowerCase().replaceAll(" ", "-")}.png`,
      });
    await page
      .getByRole("button", { name: "All templates", exact: true })
      .click();
  }
  await page.getByRole("button", { name: "සිංහල", exact: true }).click();
  if ((await page.locator(".certificate-template-card").count()) !== 1)
    throw new Error("Sinhala template filter failed");
  await page
    .getByRole("button", {
      name: "Use Siyapatha · සියපත template",
      exact: true,
    })
    .click();
  const recipient = "නදීෂා පෙරේරා";
  for (const [label, value] of [
    ["සහතිකලාභියාගේ නම", recipient],
    ["ආයතනයේ / පාසලේ නම", "සියපත අධ්‍යාපන ආයතනය"],
    ["පාඨමාලාව / ජයග්‍රහණය", "නායකත්ව හා කුසලතා සංවර්ධනය"],
    ["සහතිකයේ ප්‍රධාන ශීර්ෂය", "නායකත්ව පුහුණු සහතිකය"],
    ["අත්සන්කරුගේ නම", "කමල් පෙරේරා"],
    ["අත්සන්කරුගේ තනතුර", "වැඩසටහන් අධ්‍යක්ෂ"],
    ["දෙවන අත්සන්කරු (අත්‍යවශ්‍ය නොවේ)", "සුනිල් සිල්වා"],
    ["දෙවන අත්සන්කරුගේ තනතුර", "ආයතන ප්‍රධානී"],
  ])
    await page.getByRole("textbox", { name: label, exact: true }).fill(value);
  await page
    .getByRole("textbox", { name: "සහතිකයේ විස්තරාත්මක පෙළ", exact: true })
    .fill(
      "අප ආයතනය විසින් සංවිධානය කරන ලද නායකත්ව පුහුණු වැඩසටහන සාර්ථකව සම්පූර්ණ කරමින් දැක්වූ කැපවීම සහ විශිෂ්ට දක්ෂතාව අගය කරනු වස් මෙම සහතිකය ගෞරවයෙන් පිරිනමනු ලැබේ.\nඔබගේ ඉදිරි අධ්‍යාපන කටයුතු සාර්ථක වේවා!",
    );
  if (
    !(await page
      .locator(".certificate-canvas svg")
      .textContent()
      .then(
        (t) =>
          t.includes("නායකත්ව පුහුණු සහතිකය") && !t.includes("DATE OF ISSUE"),
      ))
  )
    throw new Error("Certificate contains uneditable English wording");
  if (
    !(await page.evaluate(() =>
      document.fonts.check('20px "Noto Sans Sinhala"'),
    ))
  )
    throw new Error("Bundled Sinhala font did not load");
  await page
    .locator(".certificate-canvas svg")
    .screenshot({ path: "artifacts/sinhala-certificate-preview.png" });
  await page.screenshot({
    path: "artifacts/sinhala-editor.png",
    fullPage: true,
  });
  await downloadPdf("Export PDF", "artifacts/sinhala-certificate.pdf", 1, true);
  await page.getByRole("button", { name: "Save design", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: /^Saved designs/ }).click();
  await page
    .getByRole("button", {
      name: `Open saved design ${recipient}`,
      exact: true,
    })
    .click();
  if (
    (await page.getByLabel("Certificate language").inputValue()) !== "si" ||
    (await page
      .getByRole("textbox", { name: "සහතිකලාභියාගේ නම", exact: true })
      .inputValue()) !== recipient
  )
    throw new Error("Sinhala saved design did not restore");
  await page.getByRole("button", { name: "සමූහ නිර්මාණ", exact: true }).click();
  await page
    .getByLabel("Import recipient CSV")
    .setInputFiles({
      name: "සිසුන්.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "\ufeffනම,පාඨමාලාව\r\nනදීෂා පෙරේරා,නායකත්ව පුහුණුව\r\nකසුන් සිල්වා,නිර්මාණශීලී චින්තනය\r\n",
      ),
    });
  await page.getByText("2 recipients ready").waitFor();
  await downloadPdf(
    "Export 2 certificates",
    "artifacts/sinhala-bulk.pdf",
    2,
    true,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/sinhala-editor-mobile.png",
    fullPage: true,
  });
  if (
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  )
    throw new Error("Sinhala editor overflows mobile width");
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(
    "PASS: five premium styles, Sinhala language/defaults/editable labels, bundled font, wrapping, saved draft, Sinhala-header CSV and portrait single/bulk A4 PDFs, mobile editor.",
  );
} finally {
  await browser.close();
}
