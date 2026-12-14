import { rasterize } from "../design/export";
import { CertificateArtwork } from "./CertificateArtwork";
import type {
  CertificateFields,
  CertificateTemplate,
  Recipient,
} from "./model";
export { downloadFile } from "../design/files";
export async function certificatePng(
  template: CertificateTemplate,
  fields: CertificateFields,
  format: "png" | "jpeg" = "png",
): Promise<string> {
  const { certificateFontCss } = await import("./fontAssets");
  await Promise.all([
    document.fonts.load('20px "Noto Sans Sinhala"'),
    document.fonts.load('40px "Great Vibes"'),
    document.fonts.load('24px "Abhaya Libre"'),
  ]);
  return rasterize(
    <CertificateArtwork
      template={template}
      fields={fields}
      fontCss={certificateFontCss}
    />,
    ((fields.paperWidth || (template.orientation === "portrait" ? 210 : 297)) /
      25.4) *
      300,
    ((fields.paperHeight || (template.orientation === "portrait" ? 297 : 210)) /
      25.4) *
      300,
    format,
  );
}

export async function createCertificatePdf(
  template: CertificateTemplate,
  fields: CertificateFields,
  recipients: Recipient[],
  onProgress: (value: number) => void,
  signal: AbortSignal,
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setCreator("PrintFlow AI · Kivo Technologies");
  pdf.setTitle(`${template.name} certificates`);
  const records = recipients.length
    ? recipients
    : [{ name: fields.recipient, course: fields.course }];
  if (records.length > 100)
    throw new Error("Export a maximum of 100 certificates per batch.");
  for (let i = 0; i < records.length; i++) {
    signal.throwIfAborted();
    const png = await certificatePng(template, {
      ...fields,
      recipient: records[i].name,
      course: records[i].course || fields.course,
      serial:
        records.length > 1
          ? `${fields.serial}-${String(i + 1).padStart(3, "0")}`
          : fields.serial,
    });
    const image = await pdf.embedPng(png);
    const page = pdf.addPage([
      ((fields.paperWidth ||
        (template.orientation === "portrait" ? 210 : 297)) /
        25.4) *
        72,
      ((fields.paperHeight ||
        (template.orientation === "portrait" ? 297 : 210)) /
        25.4) *
        72,
    ]);
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: page.getWidth(),
      height: page.getHeight(),
    });
    onProgress(i + 1);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  signal.throwIfAborted();
  return pdf.save();
}
