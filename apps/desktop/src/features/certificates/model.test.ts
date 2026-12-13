import { describe, expect, it } from "vitest";
import {
  exportError,
  initialFields,
  parseRecipients,
  templates,
  validFields,
} from "./model";
describe("certificate recipient import", () => {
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
