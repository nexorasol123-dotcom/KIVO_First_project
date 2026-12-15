import { expect, it } from "vitest";
import { sheetSerialIndices } from "../../print-sheet";
import { ticketNumberPositions } from "./artwork";
import { createTicketDraft, ticketRun, ticketTemplates } from "./model";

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
