export const pageSizes = {
  A4: [210, 297],
  A5: [148, 210],
  Letter: [215.9, 279.4],
} as const;

export const maxSerials = 1000;
export const pointsPerMillimeter = 72 / 25.4;
export type NumberingOrder = "sheet" | "cut-stack";

export const serialFonts = {
  sans: { label: "Arial", css: "Arial, sans-serif", regular: "Helvetica", bold: "Helvetica-Bold" },
  serif: { label: "Times New Roman", css: '"Times New Roman", serif', regular: "Times-Roman", bold: "Times-Bold" },
  mono: { label: "Courier New", css: '"Courier New", monospace', regular: "Courier", bold: "Courier-Bold" },
} as const;

export function sheetSerialIndices(
  sheetIndex: number,
  itemCount: number,
  itemsPerSheet: number,
  order: NumberingOrder,
) {
  const cutStack = order === "cut-stack";
  const start = cutStack ? sheetIndex : sheetIndex * itemsPerSheet;
  const stride = cutStack ? Math.ceil(itemCount / itemsPerSheet) : 1;
  const indices: number[] = [];
  for (let cell = 0; cell < itemsPerSheet; cell++) {
    const item = start + cell * stride;
    if (item >= itemCount) break;
    indices.push(item);
  }
  return indices;
}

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
  size = 1,
) {
  const scale = Math.min(width / imageWidth, height / imageHeight) * size;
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

type SheetSettings = {
  width: number;
  height: number;
  columns: number;
  rows: number;
  margin: number;
  gap: number;
  itemWidth?: number;
  itemHeight?: number;
};

export function sheetLayout({ width, height, columns, rows, margin, gap, itemWidth, itemHeight }: SheetSettings) {
  if (
    !Number.isInteger(columns) || columns < 1 || columns > 10 ||
    !Number.isInteger(rows) || rows < 1 || rows > 10 ||
    !Number.isFinite(margin) || margin < 0 || !Number.isFinite(gap) || gap < 0
  ) return null;

  const availableWidth = (width - 2 * margin - (columns - 1) * gap) / columns;
  const availableHeight = (height - 2 * margin - (rows - 1) * gap) / rows;
  const cellWidth = itemWidth ?? availableWidth;
  const cellHeight = itemHeight ?? availableHeight;
  const roundingTolerance = 0.00001;
  if (
    !Number.isFinite(cellWidth) || cellWidth <= 0 || cellWidth > availableWidth + roundingTolerance ||
    !Number.isFinite(cellHeight) || cellHeight <= 0 || cellHeight > availableHeight + roundingTolerance
  ) return null;

  const gridWidth = columns * cellWidth + (columns - 1) * gap;
  const gridHeight = rows * cellHeight + (rows - 1) * gap;
  const cells = Array.from({ length: columns * rows }, (_, index) => ({
    x: (width - gridWidth) / 2 + (index % columns) * (cellWidth + gap),
    y: (height - gridHeight) / 2 + Math.floor(index / columns) * (cellHeight + gap),
  }));
  return { width, height, cellWidth, cellHeight, cells };
}

type SheetLayout = NonNullable<ReturnType<typeof sheetLayout>>;

type SerialPlacement = {
  x: number;
  baseline: number;
  fontSize: number;
};

type SerialBorder = { color: string; width: number; textWidths: number[] };

type NumberStyle = {
  font: keyof typeof serialFonts;
  bold: boolean;
  color: string;
  border?: SerialBorder;
};

const defaultNumberStyle: NumberStyle = { font: "sans", bold: false, color: "#000000" };

export function serialBox({ x, baseline, fontSize }: SerialPlacement, textWidth: number, bordered: boolean) {
  const padding = bordered ? Math.max(2, fontSize * 0.15) : 0;
  return {
    x: x - padding,
    y: baseline - fontSize - padding,
    width: textWidth + 2 * padding,
    height: fontSize * 1.24 + 2 * padding,
  };
}

type SheetPdfOptions = {
  artwork?: Artwork;
  artworkScale?: number;
  fillCell?: boolean;
};

// Coordinates are in points from the top-left corner of the sheet or its item.
export function numberedPdf(
  sheet: SheetLayout,
  placement: SerialPlacement,
  serials: string[],
  { artwork, artworkScale, order = "sheet", style = defaultNumberStyle }: SheetPdfOptions & { order?: NumberingOrder; style?: NumberStyle } = {},
) {
  return sheetPdf(sheet, serials.length, { artwork, artworkScale }, { placement, serials, order, style });
}

export function labelPdf(sheet: SheetLayout, count: number, artwork: Artwork) {
  return sheetPdf(sheet, count, { artwork, fillCell: true });
}

export function artworkPdf(sheet: SheetLayout, count: number, artwork: Artwork, artworkScale: number) {
  return sheetPdf(sheet, count, { artwork, artworkScale });
}

function sheetPdf(
  sheet: SheetLayout,
  count: number,
  { artwork, artworkScale = 1, fillCell = false }: SheetPdfOptions,
  numbering?: { placement: SerialPlacement; serials: string[]; order: NumberingOrder; style: NumberStyle },
) {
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
    return id;
  }

  const firstPage = 3 + Number(!!artwork) + Number(!!numbering);
  const sheetCount = Math.ceil(count / sheet.cells.length);
  const pageRefs = Array.from({ length: sheetCount }, (_, i) => `${firstPage + i * 2} 0 R`);
  const point = (value: number) => value.toFixed(3);
  const rgb = (hex: string) => [1, 3, 5].map((offset) => point(Number.parseInt(hex.slice(offset, offset + 2), 16) / 255)).join(" ");
  write("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object(`<< /Type /Pages /Kids [${pageRefs.join(" ")}] /Count ${sheetCount} >>`);
  const font = numbering && serialFonts[numbering.style.font][numbering.style.bold ? "bold" : "regular"];
  const fontId = font && object(`<< /Type /Font /Subtype /Type1 /BaseFont /${font} >>`);

  const fitted = artwork && (fillCell
    ? { x: 0, y: 0, width: sheet.cellWidth, height: sheet.cellHeight }
    : fitArtwork(sheet.cellWidth, sheet.cellHeight, artwork.width, artwork.height, artworkScale));
  const imageId = artwork && object(
    `<< /Type /XObject /Subtype /Image /Width ${artwork.width} /Height ${artwork.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${artwork.jpeg.byteLength} >>`,
    artwork.jpeg,
  );

  const fontResource = fontId ? `/Font << /F1 ${fontId} 0 R >>` : "";
  const imageResource = imageId ? `/XObject << /Artwork ${imageId} 0 R >>` : "";
  for (let index = 0; index < sheetCount; index++) {
    const stream = sheetSerialIndices(index, count, sheet.cells.length, numbering?.order ?? "sheet").map((item, cellIndex) => {
      const cell = sheet.cells[cellIndex];
      const background = fitted
        ? `q ${point(fitted.width)} 0 0 ${point(fitted.height)} ${point(cell.x + fitted.x)} ${point(sheet.height - cell.y - fitted.y - fitted.height)} cm /Artwork Do Q\n`
        : "";
      if (!numbering) return background;
      const serial = numbering.serials[item];
      if (/[^\x20-\x7e]/.test(serial)) throw new Error("Use printable ASCII serials.");
      const text = serial.replace(/[()\\]/g, "\\$&");
      const { placement, style } = numbering;
      let outline = "";
      if (style.border) {
        const box = serialBox(placement, style.border.textWidths[item], true);
        const bottom = sheet.height - cell.y - box.y - box.height;
        outline = `q ${rgb(style.border.color)} RG ${point(style.border.width)} w ${point(cell.x + box.x)} ${point(bottom)} ${point(box.width)} ${point(box.height)} re S Q\n`;
      }
      return `${background}${outline}${rgb(style.color)} rg\nBT /F1 ${point(placement.fontSize)} Tf ${point(cell.x + placement.x)} ${point(sheet.height - cell.y - placement.baseline)} Td (${text}) Tj ET`;
    }).join("\n");
    object(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${point(sheet.width)} ${point(sheet.height)}] /Resources << ${fontResource} ${imageResource} >> /Contents ${firstPage + index * 2 + 1} 0 R >>`,
    );
    object(`<< /Length ${stream.length} >>`, stream);
  }

  const crossReference = length;
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) {
    write(`${String(offset).padStart(10, "0")} 00000 n \n`);
  }
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${crossReference}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}
