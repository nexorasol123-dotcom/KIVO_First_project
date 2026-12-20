export interface BusinessProfile {
  studio: string;
  address: string;
  phone: string;
  email: string;
  operator: string;
}
export interface BusinessLine {
  description: string;
  quantity: number;
  unitCents: number;
}
export interface Payment {
  id: string;
  cents: number;
  date: string;
  method: "Cash" | "Card" | "Bank";
  reference: string;
}
export interface BusinessDocument {
  id: string;
  number: string;
  type: "Quotation" | "Invoice";
  status: "Draft" | "Issued" | "Cancelled";
  customer: string;
  contact: string;
  date: string;
  validUntil: string;
  notes: string;
  lines: BusinessLine[];
  discountCents: number;
  payments: Payment[];
  sourceQuotation?: string;
  sourceJob?: string;
  jobSpecs?: { paper: string; size: string; finishing: string; notes: string };
  createdAt: string;
}
export interface ChequeEvent {
  id: string;
  at: string;
  operator: string;
  reason: string;
  kind: string;
}
export interface ChequeRecord {
  id: string;
  bank: string;
  account: string;
  number: string;
  payee: string;
  cents: number;
  date: string;
  crossing?: boolean;
  status: "Draft" | "Issued" | "Cancelled";
  events: ChequeEvent[];
}
export interface BusinessState {
  version: 1;
  revision: number;
  profile: BusinessProfile;
  documents: BusinessDocument[];
  cheques: ChequeRecord[];
  payees: string[];
  chequeDrafts?: ChequeDraft[];
  jobs?: import("./job-domain.mjs").PrintJobRecord[];
}
export interface ChequeDraft {
  id: string;
  name: string;
  layout: import("../src/features/cheques/model").ChequeLayout;
  details: import("../src/features/cheques/model").ChequeDetails;
  tracking: { number: string; account: string; operator: string };
  createdAt: string;
  savedAt: string;
}
export interface BusinessCommand {
  op: string;
  payload: Record<string, unknown>;
}
export interface CostInput {
  quantity: number;
  perSheet: number;
  sides: number;
  wastePercent: number;
  marginPercent: number;
  paperCents: number;
  inkCents: number;
  designCents: number;
  finishingCents: number;
  labourCents: number;
}
export function emptyBusiness(): BusinessState;
export function moneyCents(value: string): number;
export function documentTotals(
  doc: Pick<BusinessDocument, "lines" | "discountCents"> & {
    payments?: Payment[];
  },
): { subtotal: number; total: number; paid: number; balance: number };
export function printEstimate(input: CostInput): {
  sheets: number;
  cost: number;
  sell: number;
  profit: number;
  unit: number;
};
export function chequeKey(
  c: Pick<ChequeRecord, "bank" | "account" | "number">,
): string;
export function validateBusiness(value: unknown): BusinessState;
export function applyBusinessCommand(
  source: BusinessState,
  command: BusinessCommand,
): BusinessState;
