import { CertificateArtwork } from "./CertificateArtwork";
import type {
  CertificateFields,
  CertificateTemplate,
  Recipient,
} from "./model";
export function downloadFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
async function certificatePng(
  template: CertificateTemplate,
  fields: CertificateFields,
): Promise<string> {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { certificateFontCss } = await import("./fontAssets");
  await Promise.all([
    document.fonts.load('20px "Noto Sans Sinhala"'),
    document.fonts.load('40px "Great Vibes"'),
    document.fonts.load('24px "Abhaya Libre"'),
  ]);
  const svg = renderToStaticMarkup(
    <CertificateArtwork
      template={template}
      fields={fields}
      fontCss={certificateFontCss}
    />,
  );
  const url = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = template.orientation === "portrait" ? 2480 : 3508;
    canvas.height = template.orientation === "portrait" ? 3508 : 2480;
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("Your device could not prepare the certificate image.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL("image/png");
    canvas.width = 0;
    canvas.height = 0;
    return png;
  } finally {
    URL.revokeObjectURL(url);
  }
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
    const page = pdf.addPage(
      template.orientation === "portrait"
        ? [(210 / 25.4) * 72, (297 / 25.4) * 72]
        : [(297 / 25.4) * 72, (210 / 25.4) * 72],
    );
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
