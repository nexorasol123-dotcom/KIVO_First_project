export type PaymentMethod = "Cash" | "Card" | "Bank transfer";
export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  tracked: boolean;
  stock: number;
  reorder: number;
  active: boolean;
}
export type ProductRequest = Omit<Product, "id"> & { id?: string };
export interface SaleLine {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  price: number;
  cost: number;
}
export interface Sale {
  id: string;
  receipt: string;
  customer: string;
  createdAt: string;
  subtotal: number;
  discount: number;
  total: number;
  method: PaymentMethod;
  tendered: number;
  changeDue: number;
  lines: SaleLine[];
}
export interface StockMovement {
  id: string;
  productId: string;
  name: string;
  delta: number;
  reason: string;
  createdAt: string;
}
export interface PosSnapshot {
  products: Product[];
  sales: Sale[];
  movements: StockMovement[];
}
export interface CheckoutRequest {
  id: string;
  customer: string;
  method: PaymentMethod;
  lines: Pick<SaleLine, "productId" | "quantity" | "price">[];
  discount: number;
  tendered: number;
}
export const emptyPos: PosSnapshot = { products: [], sales: [], movements: [] };
export const currency = (cents: number) =>
  new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR", minimumFractionDigits: 2 }).format(cents / 100);
export const cents = (value: string) => {
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value.trim())) return NaN;
  const [whole, fraction = ""] = value.trim().split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(result) ? result : NaN;
};
export const dateKey = (value: string | Date) => {
  const date = new Date(value);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
};
export function salesSummary(sales: Sale[]) {
  return {
    revenue: sales.reduce((sum, sale) => sum + sale.total, 0),
    items: sales.reduce((sum, sale) => sum + sale.lines.reduce((n, line) => n + line.quantity, 0), 0),
    profit: sales.reduce((sum, sale) => sum + sale.total - sale.lines.reduce((n, line) => n + line.quantity * line.cost, 0), 0),
    discounts: sales.reduce((sum, sale) => sum + sale.discount, 0),
  };
}
