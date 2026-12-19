import { describe, it, expect } from "vitest";
import {
  applyBusinessCommand as act,
  emptyBusiness,
  documentTotals,
  moneyCents,
  printEstimate,
  validateBusiness,
} from "../../../electron/business-domain.mjs";
const quote = {
  type: "Quotation",
  customer: "Test Customer",
  contact: "0770000000",
  date: "2026-12-18",
  validUntil: "2026-12-31",
  notes: "Delivery after approval",
  lines: [{ description: "Prints", quantity: 10, unitCents: 12550 }],
  discountCents: 550,
};
const cheque = {
  bank: "Sampath Bank",
  account: "Business current",
  number: "000123",
  payee: "Test Payee",
  cents: 1250050,
  date: "2026-12-18",
  operator: "Test operator",
  reason: "",
  kind: "PDF prepared",
};
describe("business financial workflows", () => {
  it("uses exact cents and rejects unsupported decimals and negative amounts", () => {
    expect(moneyCents("12.05")).toBe(1205);
    for (const n of ["-1", "1.001", "1e4", "NaN", "1,000"])
      expect(() => moneyCents(n)).toThrow();
  });
  it("calculates sheets, wastage, costs and target margin", () => {
    const r = printEstimate({
      quantity: 100,
      perSheet: 4,
      sides: 1,
      wastePercent: 5,
      marginPercent: 30,
      paperCents: 3500,
      inkCents: 800,
      designCents: 50000,
      finishingCents: 0,
      labourCents: 30000,
    });
    expect(r.sheets).toBe(27);
    expect(r.cost).toBe(196100);
    expect(r.sell).toBe(280143);
    expect(r.profit).toBe(84043);
  });
  it("rejects invalid quantities, discounts and margins", () => {
    expect(() => documentTotals({ ...quote, discountCents: 200000 })).toThrow();
    expect(() =>
      documentTotals({
        ...quote,
        lines: [{ ...quote.lines[0], quantity: 0.5 }],
      }),
    ).toThrow();
    expect(() =>
      printEstimate({
        quantity: 1,
        perSheet: 1,
        sides: 1,
        wastePercent: 0,
        marginPercent: 100,
        paperCents: 100,
        inkCents: 0,
        designCents: 0,
        finishingCents: 0,
        labourCents: 0,
      }),
    ).toThrow();
  });
  it("saves unique numbered quotations, converts once and records advance/balance payments", () => {
    let s = act(emptyBusiness(), { op: "saveDocument", payload: quote });
    const q = s.documents[0];
    expect(documentTotals(q).total).toBe(124950);
    s = act(s, { op: "convertQuotation", payload: { id: q.id } });
    const invoice = s.documents[0];
    expect(invoice.type).toBe("Invoice");
    expect(invoice.number).not.toBe(q.number);
    expect(() =>
      act(s, { op: "convertQuotation", payload: { id: q.id } }),
    ).toThrow(/already/);
    s = act(s, {
      op: "payment",
      payload: {
        id: invoice.id,
        cents: 25000,
        date: "2026-12-18",
        method: "Bank",
        reference: "Advance",
      },
    });
    expect(documentTotals(s.documents[0]).balance).toBe(99950);
    expect(() =>
      act(s, {
        op: "payment",
        payload: {
          id: invoice.id,
          cents: 99951,
          date: "2026-12-18",
          method: "Cash",
          reference: "",
        },
      }),
    ).toThrow(/exceeds/);
    s = act(s, {
      op: "payment",
      payload: {
        id: invoice.id,
        cents: 99950,
        date: "2026-12-18",
        method: "Cash",
        reference: "Balance",
      },
    });
    expect(documentTotals(s.documents[0]).balance).toBe(0);
    expect(() =>
      act(s, { op: "saveDocument", payload: { ...quote, id: invoice.id } }),
    ).toThrow(/cannot be edited/);
  });
  it("refuses payments on quotations and cancellation after payments", () => {
    let s = act(emptyBusiness(), { op: "saveDocument", payload: quote });
    expect(() =>
      act(s, {
        op: "payment",
        payload: {
          id: s.documents[0].id,
          cents: 1,
          date: "2026-12-18",
          method: "Cash",
          reference: "",
        },
      }),
    ).toThrow();
    s = act(s, { op: "convertQuotation", payload: { id: s.documents[0].id } });
    s = act(s, {
      op: "payment",
      payload: {
        id: s.documents[0].id,
        cents: 1,
        date: "2026-12-18",
        method: "Cash",
        reference: "",
      },
    });
    expect(() =>
      act(s, {
        op: "documentStatus",
        payload: { id: s.documents[0].id, status: "Cancelled" },
      }),
    ).toThrow(/payments/);
  });
  it("requires a duplicate-copy reason and preserves immutable cheque identity", () => {
    let s = act(emptyBusiness(), { op: "prepareCheque", payload: cheque });
    const id = s.cheques[0].id;
    expect(s.cheques[0].status).toBe("Draft");
    expect(() =>
      act(s, { op: "prepareCheque", payload: { ...cheque, number: "123" } }),
    ).toThrow(/reason/);
    expect(() =>
      act(s, {
        op: "prepareCheque",
        payload: { ...cheque, crossing: false, reason: "Changed crossing" },
      }),
    ).toThrow(/different details/);
    expect(() =>
      act(s, {
        op: "prepareCheque",
        payload: { ...cheque, account: " business CURRENT " },
      }),
    ).toThrow(/reason/);
    expect(() =>
      act(s, {
        op: "prepareCheque",
        payload: { ...cheque, payee: "Changed", reason: "Correction" },
      }),
    ).toThrow(/different details/);
    s = act(s, {
      op: "prepareCheque",
      payload: { ...cheque, reason: "Printer feed jam" },
    });
    expect(s.cheques[0].id).toBe(id);
    expect(s.cheques[0].events).toHaveLength(2);
    expect(s.cheques[0].events[1].reason).toBe("Printer feed jam");
  });
  it("tracks issued/cancelled transitions and blocks reuse of cancelled numbers", () => {
    let s = act(emptyBusiness(), { op: "prepareCheque", payload: cheque });
    const id = s.cheques[0].id;
    s = act(s, {
      op: "chequeStatus",
      payload: {
        id,
        status: "Issued",
        operator: "Operator",
        reason: "Handed to payee",
      },
    });
    s = act(s, {
      op: "chequeStatus",
      payload: {
        id,
        status: "Cancelled",
        operator: "Operator",
        reason: "Returned leaf cancelled",
      },
    });
    expect(s.cheques[0].events).toHaveLength(3);
    expect(() =>
      act(s, { op: "prepareCheque", payload: { ...cheque, reason: "Reuse" } }),
    ).toThrow(/cancelled/);
  });
  it("keeps payee favourites unique and merges restored data without replacing live identities", () => {
    let s = act(emptyBusiness(), {
      op: "favourite",
      payload: { payee: "A Payee" },
    });
    s = act(s, { op: "favourite", payload: { payee: "a payee" } });
    expect(s.payees).toHaveLength(1);
    s = act(s, { op: "prepareCheque", payload: cheque });
    const imported = structuredClone(s);
    imported.cheques[0].payee = "Conflicting imported payee";
    const merged = act(s, { op: "restoreMerge", payload: { state: imported } });
    expect(merged.cheques[0].payee).toBe(cheque.payee);
    expect(() =>
      validateBusiness({ ...s, cheques: [s.cheques[0], s.cheques[0]] }),
    ).toThrow();
  });
});
