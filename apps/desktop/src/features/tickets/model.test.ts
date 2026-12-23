import { expect, it, vi } from "vitest";
import { sheetSerialIndices } from "../../print-sheet";
import { ticketNumberPositions } from "./artwork";
import { createTicketDraft, readTicketDraft, saveTicketDraft, ticketRun, ticketSearchText } from "./model";
import { ticketTemplates } from "./templates";

it("starts with a six-up A4 landscape run and supports partial cut-and-stack sheets", () => {
  const run = ticketRun({ ...createTicketDraft(ticketTemplates[1]), count: "14", order: "cut-stack" });
  expect(run.error).toBe("");
  expect(run.sheet?.cells).toHaveLength(6);
  expect(run.serials.slice(0, 3)).toEqual(["No. 0001", "No. 0002", "No. 0003"]);
  expect(sheetSerialIndices(2, run.serials.length, 6, "cut-stack")).toEqual([2, 5, 8, 11]);
});

it("rejects overflowing grids and fits long serials into both ticket sections", () => {
  const draft = createTicketDraft(ticketTemplates[0]);
  expect(ticketRun({ ...draft, width: "170" }).sheet).toBeNull();
  expect(ticketRun({ ...draft, start: "0", increment: "5", prefix: "VIP-" }).serials[1]).toBe("VIP-0005");
  const { main, stub } = ticketNumberPositions(280, 110, true, 34);
  expect(main.x + main.fontSize * 0.6 * 34).toBeLessThan(280 * 0.76);
  expect(stub.x + stub.fontSize * 0.6 * 34).toBeLessThan(280);
});

it("preserves shaped Sinhala prefixes in the run and finds text with or without joiners", () => {
  const template = ticketTemplates.find(({ id }) => id === "vedika")!;
  const draft = createTicketDraft(template);
  expect(ticketRun(draft).serials[0]).toBe("අංක 0001");
  expect(ticketRun({ ...draft, prefix: "ශ්‍රේණි " }).serials[1]).toBe("ශ්‍රේණි 0002");
  expect(ticketRun({ ...draft, prefix: "\u200d" }).serials).toEqual([]);
  expect(ticketRun({ ...draft, prefix: "අංක\n" }).serials).toEqual([]);
  expect(ticketSearchText("ප්‍රවේශ")).toBe(ticketSearchText("ප්රවේශ"));
});

it("restores ticket drafts saved before language and font settings were added", () => {
  const { language, font, ...legacy } = { ...createTicketDraft(ticketTemplates[0]), title: "Saved title", prefix: "VIP-" };
  const records = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => records.get(key),
    setItem: (key: string, value: string) => records.set(key, value),
  });
  try {
    localStorage.setItem("printflow.ticket-studio.draft.v1", JSON.stringify(legacy));
    expect(readTicketDraft()).toEqual({ ...legacy, language, font });
    const sinhala = { ...legacy, language: "si", font: "abhaya" } as const;
    saveTicketDraft(sinhala);
    expect(readTicketDraft()).toEqual(sinhala);
  } finally {
    vi.unstubAllGlobals();
  }
});
