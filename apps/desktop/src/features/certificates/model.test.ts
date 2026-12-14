import { describe, expect, it, vi } from "vitest";
import {
  exportError,
  initialFields,
  localizedFields,
  loadDesigns,
  formatCertificateDate,
  parseRecipients,
  templates,
  validFields,
} from "./model";
describe("certificate recipient import", () => {
  it("accepts Sinhala headers and names and rejects equivalent duplicate headers", () => {
    expect(
      parseRecipients("නම,පාඨමාලාව\nනදීෂා පෙරේරා,නායකත්ව පුහුණුව"),
    ).toEqual([{ name: "නදීෂා පෙරේරා", course: "නායකත්ව පුහුණුව" }]);
    expect(() => parseRecipients("name,නම\nAlex,Alex")).toThrow();
  });
  it("handles BOM, CRLF, quoted commas, escaped quotes and optional course", () => {
    expect(
      parseRecipients(
        '\ufeffname,course\r\n"Morgan, Alex","Design ""Essentials"""\r\nDaniel,\r\n',
      ),
    ).toEqual([
      { name: "Morgan, Alex", course: 'Design "Essentials"' },
      { name: "Daniel", course: "" },
    ]);
    expect(parseRecipients("name\nAlex")).toEqual([
      { name: "Alex", course: "" },
    ]);
    expect(parseRecipients('\ufeff"name"\r\n"Alex"')).toEqual([
      { name: "Alex", course: "" },
    ]);
  });
  it("rejects missing names, broken quotes, duplicates, oversized batches and mismatched columns", () => {
    for (const csv of [
      "student\nAlex",
      "name,course\n,Design",
      'name\n"Alex',
      'name\n"Alex"trailing',
      "name\nAlex\nalex",
      "name,course\nAlex",
      "name\n" +
        Array.from({ length: 101 }, (_, i) => `Person ${i}`).join("\n"),
    ])
      expect(() => parseRecipients(csv)).toThrow();
  });
});
describe("language defaults and saved-draft migration", () => {
  it("formats Sinhala dates without relying on operating-system locale support", () => {
    expect(formatCertificateDate("2026-12-13", "si")).toBe("2026 දෙසැම්බර් 13");
    expect(formatCertificateDate("2026-01-04", "si")).toBe("2026 ජනවාරි 4");
  });
  it("provides Sinhala wording and supports every template with the document schema", () => {
    const si = localizedFields("si", "Academic");
    expect(si.heading).toBe("සහතික පත්‍රය");
    expect(si.font).toBe("sinhala");
    for (const t of templates) expect(validFields(initialFields(t))).toBe(true);
  });
  it("restores older saved designs without losing edited details", () => {
    const current = initialFields(templates.find((t) => t.id === "heritage")!);
    const legacy = Object.fromEntries(
      Object.entries(current).filter(
        ([key]) =>
          ![
            "language",
            "heading",
            "presentation",
            "dateLabel",
            "footer",
            "signatory2",
            "role2",
            "layout",
            "signature",
            "signature2",
          ].includes(key),
      ),
    );
    legacy.recipient = "Existing customer";
    vi.stubGlobal("localStorage", {
      getItem: () =>
        JSON.stringify([
          {
            id: "old-1",
            templateId: "heritage",
            fields: legacy,
            savedAt: "2026-12-13T00:00:00.000Z",
          },
        ]),
    });
    try {
      const designs = loadDesigns();
      expect(designs).toHaveLength(1);
      expect(designs[0].fields.recipient).toBe("Existing customer");
      expect(designs[0].fields.heading).toBe("CERTIFICATE");
      expect(designs[0].fields.language).toBe("en");
      expect(designs[0].fields.layout).toEqual({});
      expect(designs[0].fields.signature).toBe("");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
describe("certificate field validation", () => {
  it("requires actual recipient/institution/course/signatory for export and accepts validated bulk names", () => {
    const fields = initialFields(templates[0]);
    expect(validFields(fields)).toBe(true);
    expect(exportError(fields, false)).not.toBe("");
    const complete = {
      ...fields,
      recipient: "Alex",
      organization: "Institute",
      course: "Design",
      signatory: "Teacher",
    };
    expect(exportError(complete, false)).toBe("");
    expect(exportError({ ...complete, recipient: "" }, true)).toBe("");
    expect(exportError({ ...complete, recipient: "" }, false)).not.toBe("");
  });
  it("rejects invalid draft shapes, unsafe image URLs and unexpected fonts", () => {
    const fields = initialFields(templates[0]);
    expect(
      validFields({ ...fields, logo: "https://untrusted.example/logo.png" }),
    ).toBe(false);
    expect(validFields({ ...fields, accent: "red" })).toBe(false);
    expect(validFields({ ...fields, date: "" })).toBe(false);
    expect(validFields({ ...fields, date: "2026-02-30" })).toBe(false);
    expect(validFields({ ...fields, font: "arbitrary" })).toBe(false);
    expect(validFields({ recipient: "Incomplete" })).toBe(false);
  });
});
