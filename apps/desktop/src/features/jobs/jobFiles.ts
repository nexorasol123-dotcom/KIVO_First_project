import QRCode from "qrcode";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  jobToken,
  parseJobToken,
  type PrintJobRecord,
} from "../../../electron/job-domain.mjs";
export const jobToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export async function fileDataUrl(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(Error("Could not read this file."));
    r.readAsDataURL(file);
  });
}
export async function qrImage(job: PrintJobRecord) {
  return QRCode.toDataURL(jobToken(job.id), {
    errorCorrectionLevel: "M",
    margin: 4,
    width: 360,
    color: { dark: "#101b28", light: "#ffffff" },
  });
}
export async function jobLabelPdf(job: PrintJobRecord) {
  const pdf = await PDFDocument.create(),
    font = await pdf.embedFont(StandardFonts.Helvetica),
    qr = await pdf.embedPng(await qrImage(job)),
    p = pdf.addPage([283.4646, 170.0787]);
  p.drawRectangle({
    x: 0,
    y: 154,
    width: 283.4646,
    height: 16,
    color: rgb(0.12, 0.29, 0.35),
  });
  p.drawText("PRINTFLOW / LOCAL JOB CARD", {
    x: 12,
    y: 159,
    size: 8,
    font,
    color: rgb(1, 1, 1),
  });
  p.drawImage(qr, { x: 10, y: 17, width: 124, height: 124 });
  p.drawText(job.number, { x: 141, y: 121, size: 16, font });
  p.drawText(`Due ${job.dueDate}`, { x: 141, y: 99, size: 10, font });
  p.drawText("Scan / open in PrintFlow", { x: 141, y: 77, size: 8, font });
  p.drawText("on the local workspace", { x: 141, y: 64, size: 8, font });
  p.drawText("No automatic printing", { x: 141, y: 32, size: 8, font });
  return pdf.save();
}
export async function scanJobImage(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 10000000
  )
    throw Error("Choose a QR image (PNG/JPEG/WebP) below 10 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (img.naturalWidth * img.naturalHeight > 16000000)
      throw Error(
        "QR image exceeds 16 megapixels. Crop around the code first.",
      );
    const scale = Math.min(
        1,
        1600 / Math.max(img.naturalWidth, img.naturalHeight),
      ),
      canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Image decoding unavailable.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const { default: decode } = await import("jsqr"),
      code = decode(
        ctx.getImageData(0, 0, canvas.width, canvas.height).data,
        canvas.width,
        canvas.height,
      );
    const id = code && parseJobToken(code.data);
    if (!id)
      throw Error(
        "No PrintFlow job QR found. Try a clear close-up or enter the code manually.",
      );
    return id;
  } finally {
    URL.revokeObjectURL(url);
  }
}
