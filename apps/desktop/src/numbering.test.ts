import { expect, it } from "vitest";
import { artworkPdf, fitArtwork, formatSerial, labelPdf, numberedPdf, serialBounds, sheetCutLines, sheetLayout, sheetSerialIndices } from "./print-sheet";

it("pads serials to a minimum width and preserves larger values", () => {
  expect(formatSerial(5, 4, "INV-", "-A")).toBe("INV-0005-A");
  expect(formatSerial(10000, 4, "", "")).toBe("10000");
  expect(fitArtwork(100, 100, 200, 100)).toEqual({ x: 0, y: 25, width: 100, height: 50 });
  expect(fitArtwork(100, 100, 200, 100, 0.5)).toEqual({ x: 25, y: 37.5, width: 50, height: 25 });
});

it("centers custom item sizes and rejects a grid that cannot fit the sheet", () => {
  const settings = { width: 210, height: 297, columns: 2, rows: 3, margin: 5, gap: 4 };
  const layout = sheetLayout({ ...settings, itemWidth: 90, itemHeight: 80 });
  expect(layout?.cells).toEqual([
    { x: 13, y: 24.5 }, { x: 107, y: 24.5 },
    { x: 13, y: 108.5 }, { x: 107, y: 108.5 },
    { x: 13, y: 192.5 }, { x: 107, y: 192.5 },
  ]);
  expect(sheetLayout({ ...settings, itemWidth: 99 })).toBeNull();
  expect(sheetLayout({ ...settings, rows: 0 })).toBeNull();
});

it("writes a grid of serials, keeps the final sheet partial, and embeds artwork once", async () => {
  const sheet = sheetLayout({ width: 200, height: 300, columns: 2, rows: 1, margin: 0, gap: 0 });
  if (!sheet) throw new Error("Expected a valid sheet layout");
  const image = Uint8Array.from([255, 216, 255, 217]).buffer;
  const pdf = numberedPdf(
    sheet,
    { x: 10, baseline: 30, fontSize: 12 },
    ["INV-(0001)", "INV-\\0002", "INV-0003"],
    { artwork: { width: 200, height: 300, jpeg: image } },
  );
  const bytes = new Uint8Array(await pdf.arrayBuffer());
  const text = new TextDecoder("windows-1252").decode(bytes);
  expect(pdf.type).toBe("application/pdf");
  expect(text).toContain("/Kids [5 0 R 7 0 R] /Count 2");
  expect(text).toContain(String.raw`10.000 270.000 Td (INV-\(0001\)) Tj`);
  expect(text).toContain(String.raw`110.000 270.000 Td (INV-\\0002) Tj`);
  expect(text).toContain("10.000 270.000 Td (INV-0003) Tj");
  expect(text.match(/\/Subtype \/Image/g)).toHaveLength(1);
  expect(text.match(/\/Artwork Do/g)).toHaveLength(3);
  const xref = Number(text.split("startxref\n")[1].split("\n")[0]);
  const lines = text.slice(xref).split("\n");
  expect(lines[0]).toBe("xref");
  lines.slice(3, 11).forEach((line, index) => {
    expect(text.slice(Number(line.slice(0, 10)))).toMatch(new RegExp(`^${index + 1} 0 obj`));
  });
});

it("keeps consecutive numbers in the same cut position across 100 sheets", () => {
  expect(sheetSerialIndices(0, 400, 4, "cut-stack")).toEqual([0, 100, 200, 300]);
  expect(sheetSerialIndices(1, 400, 4, "cut-stack")).toEqual([1, 101, 201, 301]);
  expect(sheetSerialIndices(99, 400, 4, "cut-stack")).toEqual([99, 199, 299, 399]);
});

it("exports each cut pile in order and leaves unused positions empty on uneven runs", async () => {
  const sheet = sheetLayout({ width: 200, height: 300, columns: 2, rows: 2, margin: 0, gap: 0 });
  if (!sheet) throw new Error("Expected a valid sheet layout");
  const serials = Array.from({ length: 10 }, (_, index) => formatSerial(5 + index * 2, 3, "RC-", ""));
  const pdf = numberedPdf(sheet, { x: 10, baseline: 30, fontSize: 12 }, serials, { order: "cut-stack" });
  const contents = [...(await pdf.text()).matchAll(/\nstream\n([\s\S]*?)\nendstream/g)];
  expect(contents.map(([, stream]) => [...stream.matchAll(/\((RC-\d+)\) Tj/g)].map(([, serial]) => serial))).toEqual([
    ["RC-005", "RC-011", "RC-017", "RC-023"],
    ["RC-007", "RC-013", "RC-019"],
    ["RC-009", "RC-015", "RC-021"],
  ]);
  expect(contents[0][1]).toContain("10.000 270.000 Td (RC-005)");
  expect(contents[1][1]).toContain("10.000 270.000 Td (RC-007)");
  expect(contents[0][1]).toContain("110.000 120.000 Td (RC-023)");
});

it("exports repeated labels at the configured size with a partial final sheet", async () => {
  const sheet = sheetLayout({ width: 200, height: 300, columns: 2, rows: 2, margin: 10, gap: 10, itemWidth: 80, itemHeight: 100 });
  if (!sheet) throw new Error("Expected a valid label sheet layout");
  const artwork = { width: 333, height: 417, jpeg: Uint8Array.from([255, 216, 255, 217]).buffer };
  const pdf = await labelPdf(sheet, 5, artwork).text();
  expect(pdf).toContain("/Kids [4 0 R 6 0 R] /Count 2");
  expect(pdf).toContain("/XObject << /Artwork 3 0 R >>");
  expect(pdf).not.toContain("/Type /Font");
  expect(pdf.match(/\/Subtype \/Image/g)).toHaveLength(1);
  const sheets = [...pdf.matchAll(/\nstream\n(q [\s\S]*?)\nendstream/g)];
  expect(sheets.map(([, content]) => content.match(/\/Artwork Do/g)?.length)).toEqual([4, 1]);
  expect(sheets[1][1]).toContain("q 80.000 0 0 100.000 15.000 155.000 cm /Artwork Do Q");
});

it("writes the selected font, number color and optional rectangle to the PDF", async () => {
  const sheet = sheetLayout({ width: 200, height: 300, columns: 1, rows: 1, margin: 0, gap: 0 });
  if (!sheet) throw new Error("Expected a valid sheet layout");
  const placement = { x: 10, baseline: 30, fontSize: 12 };
  const styled = await numberedPdf(sheet, placement, ["0015"], {
    style: { font: "mono", bold: true, color: "#ff0000", border: { color: "#0000ff", width: 2, textWidths: [28.8] } },
  }).text();
  expect(styled).toContain("/BaseFont /Courier-Bold");
  expect(styled).toContain("0.000 0.000 1.000 RG 2.000 w 8.000 265.120 32.800 18.880 re S");
  expect(styled).toContain("1.000 0.000 0.000 rg\nBT /F1 12.000 Tf 10.000 270.000 Td (0015) Tj");

  const plain = await numberedPdf(sheet, placement, ["0015"]).text();
  expect(plain).toContain("/BaseFont /Helvetica");
  expect(plain).not.toContain(" re S");
});

it("exports the fitted background without serial numbers or borders", async () => {
  const sheet = sheetLayout({ width: 200, height: 300, columns: 1, rows: 1, margin: 0, gap: 0 });
  if (!sheet) throw new Error("Expected a valid sheet layout");
  const artwork = { width: 200, height: 100, jpeg: Uint8Array.from([255, 216, 255, 217]).buffer };
  const pdf = await artworkPdf(sheet, 2, artwork, 0.5).text();
  expect(pdf.match(/100\.000 0 0 50\.000 50\.000 125\.000 cm \/Artwork Do/g)).toHaveLength(2);
  expect(pdf).not.toContain(" Tj");
  expect(pdf).not.toContain(" re S");
});

it("pairs each ticket with a rotated matching stub and adds guides only to printed tickets", async () => {
  const sheet = sheetLayout({ width: 300, height: 200, columns: 2, rows: 3, margin: 0, gap: 0 });
  if (!sheet) throw new Error("Expected a valid ticket sheet");
  const placement = { x: 10, baseline: 20, fontSize: 10 };
  const stub = {
    placement: { x: 10, baseline: 55, fontSize: 10, rotation: -90 as const },
    style: { font: "mono" as const, bold: true, color: "#b91c1c", border: { color: "#000000", width: 1, textWidths: Array<number>(7).fill(24) } },
  };
  const pdf = await numberedPdf(sheet, placement, ["0001", "0002", "0003", "0004", "0005", "0006", "0007"], { stub, cutGuides: true }).text();
  expect(pdf).toContain("/BaseFont /Helvetica");
  expect(pdf).toContain("/BaseFont /Courier-Bold");
  expect(pdf).toContain("q 0 1 -1 0 10.000 155.000 cm");
  expect(pdf).toContain("BT /F2 10.000 Tf 0.000 -10.000 Td (0001) Tj");
  const pages = [...pdf.matchAll(/\nstream\n([\s\S]*?)\nendstream/g)];
  expect(pages.map(([, content]) => [...content.matchAll(/\((\d+)\) Tj/g)].map(([, serial]) => serial))).toEqual([
    ["0001", "0001", "0002", "0002", "0003", "0003", "0004", "0004", "0005", "0005", "0006", "0006"],
    ["0007", "0007"],
  ]);
  expect(pages[0][1].match(/ m .* l/g)).toHaveLength(17);
  expect(pages[1][1].match(/ m .* l/g)).toHaveLength(4);
  expect(sheetCutLines(sheet, 2)).toHaveLength(7);
  expect(serialBounds(stub.placement, 24, 1)).toEqual({ left: 7.5, top: 18.5, right: 24.9, bottom: 47.5 });
});
