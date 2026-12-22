import type { CheckoutRequest, PosSnapshot, ProductRequest, Sale } from "./features/pos/model";
import type { CustomerRequest, JobStatus, OrderRequest, WorkspaceSnapshot } from "./features/workspace/model";

export const statuses = [
  "Draft",
  "Awaiting Operator Approval",
  "Queued",
  "Printing",
  "Completed",
  "Cancelled",
] as const;
export type Status = (typeof statuses)[number];
export interface Order {
  id: string;
  customer: string;
  service: string;
  quantity: number;
  total: number;
  status: Status;
  createdAt: string;
}
export interface Payment {
  id: string;
  orderId: string;
  amount: number;
  paidAt: string;
}
export interface Inquiry {
  id: string;
  customer: string;
  message: string;
  createdAt: string;
}
export interface Snapshot {
  orders: Order[];
  payments: Payment[];
  jobs: { id: string; orderId: string; status: string }[];
  inquiries: Inquiry[];
}
export const empty: Snapshot = {
  orders: [],
  payments: [],
  jobs: [],
  inquiries: [],
};
export const money = (value: number) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 0,
  }).format(value);
export function metrics(data: Snapshot, now = new Date()) {
  const dayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const before = now.getTime();
  const inRange = (value: string, start: number) =>
    new Date(value).getTime() >= start && new Date(value).getTime() <= before;
  const revenue = (start: number) =>
    data.payments
      .filter((p) => inRange(p.paidAt, start))
      .reduce((s, p) => s + p.amount, 0);
  return {
    today: data.orders.filter((o) => inRange(o.createdAt, dayStart)).length,
    pending: data.orders.filter(
      (o) => o.status === "Awaiting Operator Approval",
    ).length,
    active: data.jobs.filter((j) =>
      ["queued", "printing", "submitted"].includes(j.status),
    ).length,
    completed: data.orders.filter((o) => o.status === "Completed").length,
    dailyRevenue: revenue(dayStart),
    monthlyRevenue: revenue(monthStart),
    chart: Array.from({ length: 7 }, (_, i) => {
      const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 6 + i,
      );
      const end = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + 1,
      );
      return {
        label: start.toLocaleDateString("en", { weekday: "short" }),
        value: data.payments
          .filter(
            (p) =>
              new Date(p.paidAt) >= start &&
              new Date(p.paidAt) < end &&
              new Date(p.paidAt) <= now,
          )
          .reduce((s, p) => s + p.amount, 0),
      };
    }),
  };
}
export function demoSnapshot(now = new Date()): Snapshot {
  const services = [
    "Numbered bill books",
    "Certificates",
    "Product labels",
    "Event tickets",
    "Business cards",
    "Document printing",
  ];
  const customers = [
    "Nimal Perera",
    "Horizon Academy",
    "Ceylon Organics",
    "Studio Collective",
    "Amaya Fernando",
    "Lanka Traders",
  ];
  const orders: Order[] = Array.from({ length: 18 }, (_, i) => ({
    id: `PF-${String(1024 - i)}`,
    customer: customers[i % 6],
    service: services[i % 6],
    quantity: [500, 120, 1000, 250, 200, 80][i % 6],
    total: [12500, 18000, 8500, 15000, 6500, 2400][i % 6],
    status: statuses[i % statuses.length],
    createdAt: new Date(now.getTime() - i * 4 * 3600000).toISOString(),
  }));
  return {
    orders,
    payments: orders
      .filter((_, i) => i % 2 === 0)
      .map((o) => ({
        id: `PAY-${o.id}`,
        orderId: o.id,
        amount: o.total,
        paidAt: o.createdAt,
      })),
    jobs: orders
      .filter((o) => ["Queued", "Printing"].includes(o.status))
      .map((o) => ({
        id: `JOB-${o.id}`,
        orderId: o.id,
        status: o.status.toLowerCase(),
      })),
    inquiries: customers.slice(0, 3).map((customer, i) => ({
      id: `INQ-${i}`,
      customer,
      message: [
        "Can you print 500 numbered receipt books?",
        "I would like a quote for course certificates.",
        "Do you have waterproof product labels?",
      ][i],
      createdAt: now.toISOString(),
    })),
  };
}
declare global {
  interface Window {
    printflow?: {
      readDashboard: () => Promise<Snapshot>;
      readPos?: () => Promise<PosSnapshot>;
      savePosProduct?: (request: ProductRequest) => Promise<string>;
      adjustPosStock?: (request: { productId: string; delta: number; reason: string }) => Promise<void>;
      checkoutPos?: (request: CheckoutRequest) => Promise<Sale>;
      readWorkspace?: () => Promise<WorkspaceSnapshot>;
      saveCustomer?: (request: CustomerRequest) => Promise<string>;
      saveOrder?: (request: OrderRequest) => Promise<string>;
      orderAction?: (request: { id: string; action: "review" | "queue" | "cancel" }) => Promise<void>;
      recordOrderPayment?: (request: { id: string; amount: number; paymentId: string }) => Promise<void>;
      jobAction?: (request: { id: string; status: Exclude<JobStatus, "submitted">; notes: string }) => Promise<void>;
      readModel?: () => Promise<number[]>;
      readRuntime?: () => Promise<number[]>;
      generateCaption?: (request: {
        facts: Record<string, string>;
        tone: string;
        emoji: boolean;
        model: string;
      }) => Promise<string>;
      printPdf?: (bytes: number[]) => Promise<void>;
    };
  }
}
