export const MM = 72 / 25.4;
export const banks = [
  "Bank of Ceylon",
  "People’s Bank",
  "Commercial Bank",
  "Hatton National Bank",
  "Sampath Bank",
  "Seylan Bank",
  "DFCC Bank",
  "Nations Trust Bank",
  "NDB Bank",
  "Pan Asia Bank",
  "Union Bank",
  "Amana Bank",
  "HSBC",
  "Standard Chartered",
  "Custom bank",
];
export const fieldNames = [
  "date",
  "payee",
  "words",
  "amount",
  "crossing",
] as const;
export type Field = (typeof fieldNames)[number];
export type Placement = {
  x: number;
  y: number;
  width: number;
  size: number;
  lineGap?: number;
};
export interface ChequeLayout {
  version: 1;
  bank: string;
  name: string;
  printerName?: string;
  trayName?: string;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  feedX: number;
  feedY: number;
  paper: "cheque" | "a4";
  rotate: boolean;
  dateSpacing: number;
  fields: Record<Field, Placement>;
}
export interface ChequeDetails {
  payee: string;
  amount: string;
  date: string;
  crossing: boolean;
  reference: string;
}
// Approximate leaf-only coordinates derived from the user-supplied examples.
// BOC's left counterfoil is excluded. These are not bank-certified dimensions.
export const sampleBanks = [
  banks[0],
  banks[1],
  banks[2],
  "Sampath Bank",
  "NDB Bank",
  "Seylan Bank",
];
export function sampleFields(bank: string): Record<Field, Placement> | null {
  const profiles: Record<string, number[]> = {
    "Sampath Bank": [122, 11, 15, 23, 8, 34, 105, 125, 41, 46],
    "Bank of Ceylon": [123, 14, 18, 26, 11, 37, 102, 122, 42, 47],
    [banks[1]]: [122, 13, 15, 29, 8, 38, 101, 120, 45, 48],
    "Commercial Bank": [122, 12, 8, 25, 8, 36, 101, 120, 43, 48],
    "NDB Bank": [122, 12, 14, 24, 8, 35, 101, 123, 43, 47],
    "Seylan Bank": [122, 12, 13, 23, 8, 34, 101, 122, 42, 47],
  };
  const p = profiles[bank];
  return p
    ? {
        date: { x: p[0], y: p[1], width: 48, size: 10 },
        payee: { x: p[2], y: p[3], width: 155, size: 11 },
        words: { x: p[4], y: p[5], width: p[6], size: 10, lineGap: 6.5 },
        amount: { x: p[7], y: p[8], width: p[9], size: 10 },
        crossing: { x: 8, y: 17, width: 56, size: 8 },
      }
    : null;
}
export function starter(bank = banks[0]): ChequeLayout {
  return {
    version: 1,
    bank,
    name: `${bank} · starter`,
    width: 177.8,
    height: 88.9,
    offsetX: 0,
    offsetY: 0,
    feedX: 16,
    feedY: 20,
    paper: "cheque",
    rotate: false,
    dateSpacing: sampleFields(bank) ? 6.2 : 4.2,
    fields: sampleFields(bank) || {
      date: { x: 130, y: 12, width: 40, size: 10 },
      payee: { x: 24, y: 29, width: 143, size: 11 },
      words: { x: 24, y: 41, width: 112, size: 10 },
      amount: { x: 139, y: 44, width: 30, size: 11 },
      crossing: { x: 12, y: 13, width: 56, size: 9 },
    },
  };
}
const singles = [
  "Zero",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
function underThousand(n: number): string {
  if (n < 20) return singles[n];
  if (n < 100)
    return (
      [
        "",
        "",
        "Twenty",
        "Thirty",
        "Forty",
        "Fifty",
        "Sixty",
        "Seventy",
        "Eighty",
        "Ninety",
      ][Math.floor(n / 10)] + (n % 10 ? "-" + singles[n % 10] : "")
    );
  return (
    singles[Math.floor(n / 100)] +
    " Hundred" +
    (n % 100 ? " and " + underThousand(n % 100) : "")
  );
}
export function amountCents(input: string): number {
  if (!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(input.trim()))
    throw Error(
      "Enter a positive LKR amount, without commas, with at most two decimal places.",
    );
  const [whole, fraction = ""] = input.trim().split(".");
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (value <= 0 || value > 10000000000)
    throw Error(
      "This studio supports amounts above zero and up to LKR 100,000,000.",
    );
  return value;
}
export function amountWords(input: string): string {
  const cents = amountCents(input),
    rupees = Math.floor(cents / 100),
    parts: string[] = [];
  let rest = rupees;
  for (const [scale, label] of [
    [1000000, "Million"],
    [1000, "Thousand"],
  ] as const) {
    const n = Math.floor(rest / scale);
    if (n) parts.push(underThousand(n) + " " + label);
    rest %= scale;
  }
  if (rest || !parts.length) parts.push(underThousand(rest));
  return `Rupees ${parts.join(" ")}${cents % 100 ? " and Cents " + underThousand(cents % 100) : ""} Only`;
}
export function validLayout(value: unknown): value is ChequeLayout {
  if (!value || typeof value !== "object") return false;
  const d = value as ChequeLayout;
  if (
    [d.printerName, d.trayName].some(
      (v) => v !== undefined && (typeof v !== "string" || v.length > 100),
    )
  )
    return false;
  return (
    d.version === 1 &&
    typeof d.bank === "string" &&
    d.bank.length <= 100 &&
    typeof d.name === "string" &&
    d.name.length <= 120 &&
    [d.width, d.height].every(
      (n) => Number.isFinite(n) && n >= 60 && n <= 250,
    ) &&
    [d.offsetX, d.offsetY].every(
      (n) => Number.isFinite(n) && Math.abs(n) <= 30,
    ) &&
    [d.feedX, d.feedY].every((n) => Number.isFinite(n) && n >= 0 && n <= 200) &&
    ["a4", "cheque"].includes(d.paper) &&
    typeof d.rotate === "boolean" &&
    Number.isFinite(d.dateSpacing) &&
    d.dateSpacing >= 2 &&
    d.dateSpacing <= 8 &&
    !!d.fields &&
    fieldNames.every((k) => {
      const p = d.fields[k];
      return (
        !!p &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        p.x >= 0 &&
        p.y >= 0 &&
        p.x < d.width &&
        p.y < d.height &&
        Number.isFinite(p.width) &&
        p.width >= 10 &&
        p.width <= d.width &&
        Number.isFinite(p.size) &&
        p.size >= 6 &&
        p.size <= 18 &&
        (p.lineGap === undefined ||
          (Number.isFinite(p.lineGap) && p.lineGap >= 3 && p.lineGap <= 12))
      );
    })
  );
}
export function dateDigits(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
    throw Error("Choose a valid cheque date.");
  const parsed = new Date(date + "T12:00:00Z");
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  )
    throw Error("Choose a valid cheque date.");
  const [year, month, day] = date.split("-");
  return day + month + year;
}
export function textFields(details: ChequeDetails): Record<Field, string> {
  if (
    !details.payee.trim() ||
    details.payee.length > 150 ||
    !/^[\x20-\x7e]+$/.test(details.payee)
  )
    throw Error("Enter the payee’s name in English (up to 150 characters).");
  const cents = amountCents(details.amount);
  return {
    date: dateDigits(details.date),
    payee: `${details.payee.trim()} **`,
    words: amountWords(details.amount),
    amount: `**${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}**`,
    crossing: details.crossing ? "A/C PAYEE ONLY" : "",
  };
}
