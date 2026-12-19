export const emptyBusiness = () => ({
  version: 1,
  revision: 0,
  profile: { studio: "", address: "", phone: "", email: "", operator: "" },
  documents: [],
  cheques: [],
  payees: [],
});
const fail = (m) => {
  throw Error(m);
};
const text = (v, max = 160, required = false) =>
  typeof v === "string" &&
  v.length <= max &&
  (!required || v.trim()) &&
  !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v);
const integer = (v, max = 100000000000) =>
  Number.isSafeInteger(v) && v >= 0 && v <= max;
const date = (v) =>
  text(v, 10, true) &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v + "T12:00:00Z")) &&
  new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v;
export function moneyCents(value) {
  if (
    typeof value !== "string" ||
    !/^\d{1,9}(?:\.\d{1,2})?$/.test(value.trim())
  )
    fail("Enter a non-negative LKR amount with at most two decimals.");
  const [a, b = ""] = value.trim().split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
}
export function documentTotals(doc) {
  if (!Array.isArray(doc.lines) || !doc.lines.length || doc.lines.length > 100)
    fail("Add 1–100 items.");
  let subtotal = 0;
  for (const l of doc.lines) {
    if (
      !text(l.description, 120, true) ||
      !integer(l.quantity, 1000000) ||
      l.quantity < 1 ||
      !integer(l.unitCents)
    )
      fail("Check item description, whole quantity and unit price.");
    subtotal += l.quantity * l.unitCents;
  }
  if (
    !integer(subtotal) ||
    !integer(doc.discountCents) ||
    doc.discountCents > subtotal
  )
    fail("Discount cannot exceed the subtotal; check amount limits.");
  const total = subtotal - doc.discountCents;
  const paid = (doc.payments || []).reduce((n, p) => n + p.cents, 0);
  if (!integer(paid) || paid > total) fail("Payments cannot exceed the total.");
  return { subtotal, total, paid, balance: total - paid };
}
export function printEstimate(input) {
  for (const k of [
    "quantity",
    "perSheet",
    "sides",
    "wastePercent",
    "marginPercent",
  ])
    if (!Number.isFinite(input[k])) fail("Check calculator inputs.");
  if (
    !integer(input.quantity, 1000000) ||
    input.quantity < 1 ||
    !integer(input.perSheet, 1000) ||
    input.perSheet < 1 ||
    ![1, 2].includes(input.sides) ||
    input.wastePercent < 0 ||
    input.wastePercent > 100 ||
    input.marginPercent < 0 ||
    input.marginPercent > 95
  )
    fail(
      "Check quantity, copies per sheet, sides, wastage and margin (0–95%).",
    );
  for (const k of [
    "paperCents",
    "inkCents",
    "designCents",
    "finishingCents",
    "labourCents",
  ])
    if (!integer(input[k])) fail("Costs must be non-negative.");
  const sheets = Math.ceil(
    Math.ceil(input.quantity / input.perSheet) * (1 + input.wastePercent / 100),
  );
  const cost =
    sheets * (input.paperCents + input.inkCents * input.sides) +
    input.designCents +
    input.finishingCents +
    input.labourCents;
  const sell = Math.ceil(cost / (1 - input.marginPercent / 100));
  if (!integer(cost) || !integer(sell))
    fail("Estimated price exceeds supported limits.");
  return {
    sheets,
    cost,
    sell,
    profit: sell - cost,
    unit: Math.ceil(sell / input.quantity),
  };
}
export const chequeKey = (c) =>
  [
    c.bank,
    c.account,
    /^\d+$/.test(String(c.number).trim())
      ? String(c.number)
          .trim()
          .replace(/^0+(?=\d)/, "")
      : c.number,
  ]
    .map((v) => String(v).trim().toLowerCase().replace(/\s+/g, " "))
    .join("|");
function validEvent(e) {
  return (
    e &&
    text(e.id, 80, true) &&
    text(e.at, 40, true) &&
    Number.isFinite(Date.parse(e.at)) &&
    text(e.operator, 100, true) &&
    text(e.reason, 400, true) &&
    ["PDF prepared", "Print preview prepared", "Issued", "Cancelled"].includes(
      e.kind,
    )
  );
}
export function validateBusiness(s) {
  if (
    !s ||
    s.version !== 1 ||
    !integer(s.revision) ||
    !s.profile ||
    !["studio", "address", "phone", "email", "operator"].every((k) =>
      text(
        s.profile[k],
        k === "address" ? 180 : k === "studio" ? 50 : k === "phone" ? 80 : 100,
      ),
    ) ||
    !Array.isArray(s.documents) ||
    s.documents.length > 10000 ||
    !Array.isArray(s.cheques) ||
    s.cheques.length > 10000 ||
    !Array.isArray(s.payees) ||
    s.payees.length > 2000 ||
    s.payees.some((p) => !text(p, 150, true))
  )
    fail("Invalid business backup or state.");
  const ids = new Set(),
    numbers = new Set();
  for (const d of s.documents) {
    if (
      !d ||
      !text(d.id, 80, true) ||
      ids.has(d.id) ||
      !text(d.number, 40, true) ||
      numbers.has(d.number) ||
      !["Quotation", "Invoice"].includes(d.type) ||
      !["Draft", "Issued", "Cancelled"].includes(d.status) ||
      !text(d.customer, 160, true) ||
      !text(d.createdAt, 40, true) ||
      !Number.isFinite(Date.parse(d.createdAt)) ||
      (d.sourceQuotation !== undefined && !text(d.sourceQuotation, 80, true)) ||
      !text(d.contact, 180) ||
      !date(d.date) ||
      !date(d.validUntil) ||
      !text(d.notes, 260) ||
      !Array.isArray(d.payments) ||
      d.payments.some(
        (p) =>
          !text(p.id, 80, true) ||
          !integer(p.cents) ||
          p.cents === 0 ||
          !date(p.date) ||
          !["Cash", "Card", "Bank"].includes(p.method) ||
          !text(p.reference, 160),
      )
    )
      fail("Invalid quotation/invoice record.");
    documentTotals(d);
    if (d.type === "Quotation" && d.payments.length)
      fail("Quotations cannot hold payments.");
    ids.add(d.id);
    numbers.add(d.number);
  }
  const keys = new Set();
  for (const c of s.cheques) {
    if (
      !c ||
      !text(c.id, 80, true) ||
      ids.has(c.id) ||
      !text(c.bank, 100, true) ||
      !text(c.account, 100, true) ||
      !text(c.number, 20, true) ||
      !/^[A-Za-z0-9-]+$/.test(c.number) ||
      !text(c.payee, 150, true) ||
      (c.crossing !== undefined && typeof c.crossing !== "boolean") ||
      !integer(c.cents) ||
      !c.cents ||
      !date(c.date) ||
      !["Draft", "Issued", "Cancelled"].includes(c.status) ||
      !Array.isArray(c.events) ||
      !c.events.length ||
      c.events.length > 1000 ||
      !c.events.every(validEvent) ||
      keys.has(chequeKey(c))
    )
      fail("Invalid or duplicate cheque record.");
    keys.add(chequeKey(c));
    ids.add(c.id);
  }
  if (JSON.stringify(s).length > 12000000)
    fail("Business storage exceeds the 12 MB limit.");
  return s;
}
export function applyBusinessCommand(source, command) {
  validateBusiness(source);
  if (!command || typeof command.op !== "string" || !command.payload)
    fail("Invalid business command.");
  const s = structuredClone(source),
    p = command.payload,
    now = new Date().toISOString(),
    uuid = () => crypto.randomUUID();
  if (command.op === "profile") {
    if (
      !["studio", "address", "phone", "email", "operator"].every((k) =>
        text(
          p[k],
          k === "address"
            ? 180
            : k === "studio"
              ? 50
              : k === "phone"
                ? 80
                : 100,
        ),
      )
    )
      fail("Check business details.");
    s.profile = {
      studio: p.studio,
      address: p.address,
      phone: p.phone,
      email: p.email,
      operator: p.operator,
    };
  } else if (command.op === "saveDocument") {
    const old = s.documents.find((d) => d.id === p.id);
    if (old && old.status !== "Draft")
      fail("Issued/cancelled documents cannot be edited. Create a new draft.");
    const type = old?.type || p.type;
    if (!["Quotation", "Invoice"].includes(type))
      fail("Choose quotation or invoice.");
    let sequence = 1;
    const prefix = type === "Invoice" ? "INV" : "QUO";
    while (
      s.documents.some(
        (d) =>
          d.number ===
          `${prefix}-${new Date().getFullYear()}-${String(sequence).padStart(5, "0")}`,
      )
    )
      sequence++;
    const d = {
      id: old?.id || uuid(),
      number:
        old?.number ||
        `${prefix}-${new Date().getFullYear()}-${String(sequence).padStart(5, "0")}`,
      type,
      status: "Draft",
      customer: p.customer,
      contact: p.contact,
      date: p.date,
      validUntil: p.validUntil,
      notes: p.notes,
      lines: p.lines,
      discountCents: p.discountCents,
      payments: old?.payments || [],
      createdAt: old?.createdAt || now,
    };
    s.documents = s.documents.filter((v) => v.id !== d.id);
    s.documents.unshift(d);
  } else if (command.op === "convertQuotation") {
    const q = s.documents.find(
      (d) =>
        d.id === p.id && d.type === "Quotation" && d.status !== "Cancelled",
    );
    if (!q) fail("Quotation not found.");
    if (s.documents.some((d) => d.sourceQuotation === q.id))
      fail("This quotation already has an invoice.");
    const next = applyBusinessCommand(s, {
      op: "saveDocument",
      payload: { ...q, id: undefined, type: "Invoice" },
    });
    next.documents[0].sourceQuotation = q.id;
    return validateBusiness(next);
  } else if (command.op === "documentStatus") {
    const d = s.documents.find((d) => d.id === p.id);
    if (
      !d ||
      !["Issued", "Cancelled"].includes(p.status) ||
      d.status === "Cancelled"
    )
      fail("Invalid document transition.");
    if (p.status === "Cancelled" && d.payments.length)
      fail(
        "This document has payments. Refund/reconciliation must be handled before cancellation; no payment records were changed.",
      );
    d.status = p.status;
  } else if (command.op === "payment") {
    const d = s.documents.find(
      (d) => d.id === p.id && d.type === "Invoice" && d.status !== "Cancelled",
    );
    if (
      !d ||
      !integer(p.cents) ||
      p.cents <= 0 ||
      !date(p.date) ||
      !["Cash", "Card", "Bank"].includes(p.method) ||
      !text(p.reference, 160)
    )
      fail("Check invoice payment.");
    if (p.cents > documentTotals(d).balance)
      fail("Payment exceeds outstanding balance.");
    d.payments.push({
      id: uuid(),
      cents: p.cents,
      date: p.date,
      method: p.method,
      reference: p.reference,
    });
    d.status = "Issued";
  } else if (command.op === "favourite") {
    if (!text(p.payee, 150, true)) fail("Enter a payee name.");
    const clean = p.payee.trim();
    s.payees = s.payees.filter((n) => n.toLowerCase() !== clean.toLowerCase());
    if (!p.remove) s.payees.push(clean);
    s.payees.sort((a, b) => a.localeCompare(b));
  } else if (command.op === "prepareCheque") {
    if (!text(p.operator, 100, true))
      fail("Enter the operator name for the preparation history.");
    const old = s.cheques.find((c) => chequeKey(c) === chequeKey(p));
    if (old) {
      if (old.status === "Cancelled")
        fail("This cheque number is cancelled. Use a different leaf.");
      if (
        old.payee !== p.payee ||
        old.cents !== p.cents ||
        old.date !== p.date ||
        (old.crossing !== undefined && old.crossing !== (p.crossing !== false))
      )
        fail(
          "Duplicate cheque number has different details. Load the original or use a new cheque number.",
        );
      if (!text(p.reason, 400, true))
        fail(
          "Duplicate cheque number: enter a reason for preparing another copy.",
        );
    }
    const c = old || {
      id: uuid(),
      bank: p.bank,
      account: p.account,
      number: p.number,
      payee: p.payee,
      cents: p.cents,
      date: p.date,
      crossing: p.crossing !== false,
      status: "Draft",
      events: [],
    };
    c.events.push({
      id: uuid(),
      at: now,
      operator: p.operator.trim(),
      kind: p.kind === "Print preview prepared" ? p.kind : "PDF prepared",
      reason: old ? p.reason.trim() : "Initial preparation",
    });
    if (!old) s.cheques.unshift(c);
  } else if (command.op === "chequeStatus") {
    const c = s.cheques.find((c) => c.id === p.id);
    if (
      !c ||
      c.status === "Cancelled" ||
      !["Issued", "Cancelled"].includes(p.status) ||
      !text(p.operator, 100, true) ||
      !text(p.reason, 400, true)
    )
      fail("Choose a cheque and provide operator and reason.");
    c.status = p.status;
    c.events.push({
      id: uuid(),
      at: now,
      operator: p.operator,
      reason: p.reason,
      kind: p.status,
    });
  } else if (command.op === "restoreMerge") {
    const incoming = validateBusiness(p.state);
    for (const d of incoming.documents)
      if (
        !s.documents.some((old) => old.id === d.id || old.number === d.number)
      )
        s.documents.push(d);
    for (const c of incoming.cheques)
      if (
        !s.cheques.some(
          (old) => old.id === c.id || chequeKey(old) === chequeKey(c),
        )
      )
        s.cheques.push(c);
    for (const name of incoming.payees)
      if (
        !s.payees.some(
          (n) => n.trim().toLowerCase() === name.trim().toLowerCase(),
        )
      )
        s.payees.push(name);
    if (!s.profile.studio) s.profile = incoming.profile;
  } else fail("Unsupported business command.");
  s.revision++;
  return validateBusiness(s);
}
