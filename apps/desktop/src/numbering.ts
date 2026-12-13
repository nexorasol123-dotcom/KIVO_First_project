export const pageSizes = {
  A4: [210, 297],
  A5: [148, 210],
  Letter: [215.9, 279.4],
} as const;

export const maxPages = 1000;
export const pointsPerMillimeter = 72 / 25.4;

export function formatSerial(
  value: number,
  digits: number,
  prefix: string,
  suffix: string,
) {
  return prefix + String(value).padStart(digits, "0") + suffix;
}

export function fitArtwork(
  width: number,
  height: number,
  imageWidth: number,
  imageHeight: number,
) {
  const scale = Math.min(width / imageWidth, height / imageHeight);
  const fittedWidth = imageWidth * scale;
  const fittedHeight = imageHeight * scale;
  return {
    x: (width - fittedWidth) / 2,
    y: (height - fittedHeight) / 2,
    width: fittedWidth,
    height: fittedHeight,
  };
}

export type Artwork = {
  width: number;
  height: number;
  jpeg: ArrayBuffer;
};

type PdfPage = {
  width: number;
  height: number;
  x: number;
  baseline: number;
  fontSize: number;
};

// The page coordinates are in points, with the text baseline measured from the top.
export function numberedPdf(page: PdfPage, serials: string[], artwork?: Artwork) {
  const chunks: (string | ArrayBuffer)[] = [];
  const offsets = [0];
  let length = 0;
  const write = (chunk: string | ArrayBuffer) => {
    chunks.push(chunk);
    length += typeof chunk === "string" ? chunk.length : chunk.byteLength;
  };
  function object(body: string, stream?: string | ArrayBuffer) {
    const id = offsets.length;
    offsets.push(length);
    write(`${id} 0 obj\n${body}`);
    if (stream !== undefined) {
      write("\nstream\n");
      write(stream);
      write("\nendstream");
    }
    write("\nendobj\n");
  }

  const firstPage = artwork ? 5 : 4;
  const pageRefs = serials.map((_, i) => `${firstPage + i * 2} 0 R`);
  const point = (value: number) => value.toFixed(3);
  write("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object(`<< /Type /Pages /Kids [${pageRefs.join(" ")}] /Count ${serials.length} >>`);
  object("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  let background = "";
  if (artwork) {
    object(
      `<< /Type /XObject /Subtype /Image /Width ${artwork.width} /Height ${artwork.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${artwork.jpeg.byteLength} >>`,
      artwork.jpeg,
    );
    const fitted = fitArtwork(page.width, page.height, artwork.width, artwork.height);
    background = `q ${point(fitted.width)} 0 0 ${point(fitted.height)} ${point(fitted.x)} ${point(fitted.y)} cm /Artwork Do Q\n`;
  }

  const resources = artwork ? "/XObject << /Artwork 4 0 R >>" : "";
  serials.forEach((serial, index) => {
    if (/[^\x20-\x7e]/.test(serial)) throw new Error("Use printable ASCII serials.");
    const text = serial.replace(/[()\\]/g, "\\$&");
    const stream = `${background}BT /F1 ${point(page.fontSize)} Tf ${point(page.x)} ${point(page.height - page.baseline)} Td (${text}) Tj ET`;
    object(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${point(page.width)} ${point(page.height)}] /Resources << /Font << /F1 3 0 R >> ${resources} >> /Contents ${firstPage + index * 2 + 1} 0 R >>`,
    );
    object(`<< /Length ${stream.length} >>`, stream);
  });

  const crossReference = length;
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) {
    write(`${String(offset).padStart(10, "0")} 00000 n \n`);
  }
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${crossReference}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}
