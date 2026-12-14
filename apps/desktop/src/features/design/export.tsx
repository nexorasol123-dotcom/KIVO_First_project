import type { ReactNode } from "react";
import { DesignArtwork } from "./Artwork";
import type { DesignDocument } from "./model";
import { dataUrlBlob } from "./files";
export { downloadFile } from "./files";
export async function rasterize(
  artwork: ReactNode,
  width: number,
  height: number,
  format: "png" | "jpeg" = "png",
): Promise<string> {
  if (width * height > 40000000)
    throw new Error(
      "Export exceeds 40 megapixels. Reduce export DPI or canvas size.",
    );
  const { renderToStaticMarkup } = await import("react-dom/server");
  const url = URL.createObjectURL(
    new Blob([renderToStaticMarkup(artwork)], {
      type: "image/svg+xml;charset=utf-8",
    }),
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width);
    canvas.height = Math.round(height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not allocate export canvas.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL(`image/${format}`, 0.96);
    canvas.width = canvas.height = 0;
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function pageImage(
  doc: DesignDocument,
  page: number,
  format: "png" | "jpeg" = "png",
) {
  const [{ certificateFontCss }, { default: tamil }] = await Promise.all([
    import("../certificates/fontAssets"),
    import("../../assets/fonts/NotoSansTamil.ttf?inline"),
  ]);
  const fontCss =
    certificateFontCss +
    `@font-face{font-family:'Noto Sans Tamil';src:url('${tamil}') format('truetype');}`;
  return rasterize(
    <DesignArtwork doc={doc} page={page} fontCss={fontCss} />,
    (doc.width * doc.dpi) / 96,
    (doc.height * doc.dpi) / 96,
    format,
  );
}
export async function exportDesign(
  doc: DesignDocument,
  format: "png" | "jpeg" | "pdf",
  pages: number[],
  progress: (v: string) => void,
): Promise<Blob> {
  if (format !== "pdf") {
    progress("Rendering image…");
    return dataUrlBlob(await pageImage(doc, pages[0], format));
  }
  const { PDFDocument, rgb } = await import("pdf-lib"),
    pdf = await PDFDocument.create();
  pdf.setTitle(doc.name);
  pdf.setCreator("PrintFlow AI · Kivo Technologies");
  const b = (doc.bleed * 72) / 25.4,
    mark = doc.cropMarks ? 12 : 0,
    pad = b + mark,
    w = (doc.width * 72) / 96,
    h = (doc.height * 72) / 96;
  for (let i = 0; i < pages.length; i++) {
    progress(`Rendering page ${i + 1} / ${pages.length}`);
    const image = await pdf.embedPng(await pageImage(doc, pages[i]));
    const page = pdf.addPage([w + 2 * pad, h + 2 * pad]);
    page.drawRectangle({
      x: mark,
      y: mark,
      width: w + 2 * b,
      height: h + 2 * b,
      color: rgb(1, 1, 1),
    });
    if (b) {
      page.drawImage(image, {
        x: mark,
        y: mark,
        width: w + 2 * b,
        height: h + 2 * b,
      });
    }
    page.drawImage(image, { x: pad, y: pad, width: w, height: h });
    page.setTrimBox(pad, pad, w, h);
    page.setBleedBox(mark, mark, w + 2 * b, h + 2 * b);
    if (doc.cropMarks)
      for (const x of [pad, pad + w])
        for (const y of [pad, pad + h]) {
          page.drawLine({
            start: { x: x + (x === pad ? -b - 10 : b + 3), y },
            end: { x: x + (x === pad ? -b - 3 : b + 10), y },
            thickness: 0.4,
            color: rgb(0.15, 0.15, 0.15),
          });
          page.drawLine({
            start: { x, y: y + (y === pad ? -b - 10 : b + 3) },
            end: { x, y: y + (y === pad ? -b - 3 : b + 10) },
            thickness: 0.4,
            color: rgb(0.15, 0.15, 0.15),
          });
        }
    await new Promise((r) => setTimeout(r, 0));
  }
  return new Blob([new Uint8Array(await pdf.save())], {
    type: "application/pdf",
  });
}
