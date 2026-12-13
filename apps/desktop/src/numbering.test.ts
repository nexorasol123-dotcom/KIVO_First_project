import { expect, it } from "vitest";
import { fitArtwork, formatSerial, numberedPdf } from "./numbering";

it("pads serials to a minimum width and preserves larger values", () => {
  expect(formatSerial(5, 4, "INV-", "-A")).toBe("INV-0005-A");
  expect(formatSerial(10000, 4, "", "")).toBe("10000");
  expect(fitArtwork(100, 100, 200, 100)).toEqual({ x: 0, y: 25, width: 100, height: 50 });
});

it("writes one page per serial and includes the artwork stream only once", async () => {
  const image = Uint8Array.from([255, 216, 255, 217]).buffer;
  const pdf = numberedPdf(
    { width: 200, height: 300, x: 10, baseline: 30, fontSize: 12 },
    ["INV-(0001)", "INV-\\0002"],
    { width: 200, height: 300, jpeg: image },
  );
  const bytes = new Uint8Array(await pdf.arrayBuffer());
  const text = new TextDecoder("windows-1252").decode(bytes);
  expect(pdf.type).toBe("application/pdf");
  expect(text).toContain("/Kids [5 0 R 7 0 R] /Count 2");
  expect(text).toContain(String.raw`(INV-\(0001\)) Tj`);
  expect(text).toContain(String.raw`(INV-\\0002) Tj`);
  expect(text.match(/\/Subtype \/Image/g)).toHaveLength(1);
  expect(text.match(/\/Artwork Do/g)).toHaveLength(2);
  const xref = Number(text.split("startxref\n")[1].split("\n")[0]);
  const lines = text.slice(xref).split("\n");
  expect(lines[0]).toBe("xref");
  lines.slice(3, 11).forEach((line, index) => {
    expect(text.slice(Number(line.slice(0, 10)))).toMatch(new RegExp(`^${index + 1} 0 obj`));
  });
});
