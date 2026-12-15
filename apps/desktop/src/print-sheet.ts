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

export type SerialRotation = 0 | 90 | 180 | -90;

export type SerialPlacement = {
  x: number;
  baseline: number;
  fontSize: number;
  rotation?: SerialRotation;
};

type SerialBorder = { color: string; width: number; textWidths: number[] };

export type NumberStyle = {
  font: keyof typeof serialFonts;
  bold: boolean;
  color: string;
  border?: SerialBorder;
};

type SerialImprint = { placement: SerialPlacement; style: NumberStyle };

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

export function serialBounds(placement: SerialPlacement, textWidth: number, borderWidth: number) {
  const local = serialBox({ x: 0, baseline: placement.fontSize, fontSize: placement.fontSize }, textWidth, borderWidth > 0);
  const stroke = borderWidth / 2;
  const left = local.x - stroke;
  const top = local.y - stroke;
  const right = local.x + local.width + stroke;
  const bottom = local.y + local.height + stroke;
  const edges = {
    0: [left, top, right, bottom],
    90: [-bottom, left, -top, right],
    180: [-right, -bottom, -left, -top],
    [-90]: [top, -right, bottom, -left],
  }[placement.rotation ?? 0];
  const originY = placement.baseline - placement.fontSize;
  return { left: placement.x + edges[0], top: originY + edges[1], right: placement.x + edges[2], bottom: originY + edges[3] };
}

export function sheetCutLines(sheet: SheetLayout, occupied: number) {
  const lines = new Map<string, [number, number, number, number]>();
  for (const { x, y } of sheet.cells.slice(0, occupied)) {
    const right = x + sheet.cellWidth;
    const bottom = y + sheet.cellHeight;
    const edges: [number, number, number, number][] = [
      [x, y, right, y], [x, bottom, right, bottom], [x, y, x, bottom], [right, y, right, bottom],
    ];
    for (const edge of edges) lines.set(edge.map((coordinate) => coordinate.toFixed(3)).join(","), edge);
  }
  return [...lines.values()];
}

type SheetPdfOptions = {
  artwork?: Artwork;
  artworkScale?: number;
  fillCell?: boolean;
  cutGuides?: boolean;
};

// Coordinates are in points from the top-left corner of the sheet or its item.
export function numberedPdf(
  sheet: SheetLayout,
  placement: SerialPlacement,
  serials: string[],
  { artwork, artworkScale, fillCell, cutGuides, order = "sheet", style = defaultNumberStyle, stub }: SheetPdfOptions & {
    order?: NumberingOrder;
    style?: NumberStyle;
    stub?: SerialImprint;
  } = {},
) {
  const imprints = [{ placement, style }];
  if (stub) imprints.push(stub);
  return sheetPdf(sheet, serials.length, { artwork, artworkScale, fillCell, cutGuides }, { imprints, serials, order });
}

export function labelPdf(sheet: SheetLayout, count: number, artwork: Artwork) {
  return sheetPdf(sheet, count, { artwork, fillCell: true });
}

export function artworkPdf(sheet: SheetLayout, count: number, artwork: Artwork, artworkScale: number, cutGuides = false) {
  return sheetPdf(sheet, count, { artwork, artworkScale, cutGuides });
}

function sheetPdf(
  sheet: SheetLayout,
  count: number,
  { artwork, artworkScale = 1, fillCell = false, cutGuides = false }: SheetPdfOptions,
  numbering?: { imprints: SerialImprint[]; serials: string[]; order: NumberingOrder },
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

  const fontFor = (style: NumberStyle) => serialFonts[style.font][style.bold ? "bold" : "regular"];
  const fonts = [...new Set(numbering?.imprints.map(({ style }) => fontFor(style)))];
  const firstPage = 3 + Number(!!artwork) + fonts.length;
  const sheetCount = Math.ceil(count / sheet.cells.length);
  const pageRefs = Array.from({ length: sheetCount }, (_, i) => `${firstPage + i * 2} 0 R`);
  const point = (value: number) => value.toFixed(3);
  const rgb = (hex: string) => [1, 3, 5].map((offset) => point(Number.parseInt(hex.slice(offset, offset + 2), 16) / 255)).join(" ");
  write("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object(`<< /Type /Pages /Kids [${pageRefs.join(" ")}] /Count ${sheetCount} >>`);
  const fontIds = fonts.map((font) => object(`<< /Type /Font /Subtype /Type1 /BaseFont /${font} >>`));

  const fitted = artwork && (fillCell
    ? { x: 0, y: 0, width: sheet.cellWidth, height: sheet.cellHeight }
    : fitArtwork(sheet.cellWidth, sheet.cellHeight, artwork.width, artwork.height, artworkScale));
  const imageId = artwork && object(
    `<< /Type /XObject /Subtype /Image /Width ${artwork.width} /Height ${artwork.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${artwork.jpeg.byteLength} >>`,
    artwork.jpeg,
  );

  const fontResource = fontIds.length ? `/Font << ${fontIds.map((id, index) => `/F${index + 1} ${id} 0 R`).join(" ")} >>` : "";
  const imageResource = imageId ? `/XObject << /Artwork ${imageId} 0 R >>` : "";
  function imprintCommands({ placement, style }: SerialImprint, cell: { x: number; y: number }, item: number, text: string) {
    const fontKey = `/F${fonts.indexOf(fontFor(style)) + 1}`;
    const rotation = placement.rotation ?? 0;
    const local = rotation ? { x: 0, baseline: placement.fontSize, fontSize: placement.fontSize } : placement;
    const origin = rotation ? { x: 0, y: 0 } : { x: cell.x, y: sheet.height - cell.y };
    let outline = "";
    if (style.border) {
      const box = serialBox(local, style.border.textWidths[item], true);
      outline = `q ${rgb(style.border.color)} RG ${point(style.border.width)} w ${point(origin.x + box.x)} ${point(origin.y - box.y - box.height)} ${point(box.width)} ${point(box.height)} re S Q\n`;
    }
    const content = `${outline}${rgb(style.color)} rg\nBT ${fontKey} ${point(local.fontSize)} Tf ${point(origin.x + local.x)} ${point(origin.y - local.baseline)} Td (${text}) Tj ET`;
    if (!rotation) return content;
    const matrix = { 90: "0 -1 1 0", 180: "-1 0 0 -1", [-90]: "0 1 -1 0" }[rotation];
    const top = sheet.height - cell.y - placement.baseline + placement.fontSize;
    return `q ${matrix} ${point(cell.x + placement.x)} ${point(top)} cm\n${content}\nQ`;
  }

  for (let index = 0; index < sheetCount; index++) {
    const items = sheetSerialIndices(index, count, sheet.cells.length, numbering?.order ?? "sheet");
    const content = items.map((item, cellIndex) => {
      const cell = sheet.cells[cellIndex];
      const background = fitted
        ? `q ${point(fitted.width)} 0 0 ${point(fitted.height)} ${point(cell.x + fitted.x)} ${point(sheet.height - cell.y - fitted.y - fitted.height)} cm /Artwork Do Q\n`
        : "";
      if (!numbering) return background;
      const serial = numbering.serials[item];
      if (/[^\x20-\x7e]/.test(serial)) throw new Error("Use printable ASCII serials.");
      const text = serial.replace(/[()\\]/g, "\\$&");
      return background + numbering.imprints.map((imprint) => imprintCommands(imprint, cell, item, text)).join("\n");
    }).join("\n");
    const guides = cutGuides ? sheetCutLines(sheet, items.length).map(([x1, y1, x2, y2]) =>
      `${point(x1)} ${point(sheet.height - y1)} m ${point(x2)} ${point(sheet.height - y2)} l`,
    ).join("\n") : "";
    const stream = guides ? `${content}\nq 0.45 G 0.4 w [3 3] 0 d\n${guides}\nS Q` : content;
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
