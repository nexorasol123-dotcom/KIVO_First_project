import { PDFDocument } from "pdf-lib";
import { currency, type Sale } from "./model";
import { downloadFile } from "../design/files";

export async function receiptPdf(sale: Sale) {
  await Promise.all([
    document.fonts.load('24px "POS Sinhala"', "සිංහල"),
    document.fonts.load('24px "POS Tamil"', "தமிழ்"),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 576;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Receipt export unavailable.");
  context.font = 'bold 24px "Segoe UI", "POS Sinhala", "POS Tamil", sans-serif';
  const wrap = (name: string) => {
    const lines: string[] = [];
    let line = "";
    for (const { segment: char } of new Intl.Segmenter("si", { granularity: "grapheme" }).segment(name)) {
      if (context.measureText(line + char).width > 510 && line) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
    if (line) lines.push(line);
    return lines;
  };
  const customer = wrap(sale.customer);
  const names = sale.lines.map(line => wrap(line.name));
  canvas.height = 550 + customer.length * 34 + names.reduce((n, lines) => n + lines.length * 34 + 48, 0);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#101010";
  let y = 48;
  const text = (value: string, align: CanvasTextAlign = "left", bold = false, size = 24, maxWidth = 512) => {
    context.font = `${bold ? "bold " : ""}${size}px "Segoe UI", "POS Sinhala", "POS Tamil", sans-serif`;
    context.textAlign = align;
    context.fillText(value, align === "center" ? 288 : align === "right" ? 544 : 32, y, maxWidth);
    y += 34;
  };
  const rule = () => {
    context.strokeStyle = "#aaa";
    context.beginPath();
    context.moveTo(32, y - 10);
    context.lineTo(544, y - 10);
    context.stroke();
    y += 18;
  };
  text("PrintFlow AI", "center", true, 34);
  text("Sales receipt", "center");
  text(sale.receipt, "center", true);
  text(new Date(sale.createdAt).toLocaleString("en-LK"), "center");
  customer.forEach(line => text(line));
  rule();
  sale.lines.forEach((line, index) => {
    names[index].forEach(name => text(name, "left", true));
    const baseline = y;
    text(`${line.quantity} x ${currency(line.price)}`, "left", false, 20, 250);
    y = baseline;
    text(currency(line.price * line.quantity), "right", false, 20, 250);
    y += 14;
  });
  rule();
  for (const [label, value] of [
    ["Subtotal", currency(sale.subtotal)], ["Discount", currency(sale.discount)],
    ["Total", currency(sale.total)], ["Paid (" + sale.method + ")", currency(sale.tendered)],
    ["Change", currency(sale.changeDue)],
  ]) {
    const baseline = y;
    text(label, "left", label === "Total", 22, 250);
    y = baseline;
    text(value, "right", label === "Total", 22, 250);
  }
  rule();
  text("Thank you!", "center", true);
  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng(canvas.toDataURL("image/png"));
  const width = 80 * 72 / 25.4;
  const height = canvas.height * width / canvas.width;
  const page = pdf.addPage([width, height]);
  page.drawImage(image, { x: 0, y: 0, width, height });
  pdf.setTitle(sale.receipt);
  return pdf.save();
}

export async function downloadReceipt(sale: Sale) {
  const bytes = await receiptPdf(sale);
  downloadFile(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), `${sale.receipt}.pdf`);
}
