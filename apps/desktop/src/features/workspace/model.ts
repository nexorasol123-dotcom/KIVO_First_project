import type { Order } from "../../model";

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
}
export type CustomerRequest = Omit<Customer, "id" | "createdAt"> & { id?: string };
export interface WorkspaceOrder extends Order {
  customerId: string | null;
  dueDate: string;
  priority: "Normal" | "Urgent";
  notes: string;
  paid: number;
  pos: boolean;
}
export interface OrderRequest {
  id?: string;
  customer: string;
  customerId: string | null;
  service: string;
  quantity: number;
  total: number;
  dueDate: string;
  priority: "Normal" | "Urgent";
  notes: string;
}
export type JobStatus = "queued" | "printing" | "submitted" | "completed" | "failed";
export interface WorkspaceJob {
  id: string;
  orderId: string;
  status: JobStatus;
  customer: string;
  service: string;
  quantity: number;
  updatedAt: string;
  notes: string;
  dueDate: string;
  priority: "Normal" | "Urgent";
}
export interface WorkspaceSnapshot {
  customers: Customer[];
  orders: WorkspaceOrder[];
  jobs: WorkspaceJob[];
}
export const emptyWorkspace: WorkspaceSnapshot = { customers: [], orders: [], jobs: [] };
export const blankCustomer: CustomerRequest = { name: "", phone: "", email: "", address: "", notes: "" };
export const blankOrder: OrderRequest = { customer: "", customerId: null, service: "", quantity: 1, total: 0, dueDate: "", priority: "Normal", notes: "" };
export const matches = (query: string, ...values: string[]) =>
  values.some(value => value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
export function customerOrders(customer: Customer, orders: WorkspaceOrder[], profiles: Customer[]) {
  const name = customer.name.toLocaleLowerCase().trim();
  const uniqueName = profiles.filter(profile => profile.name.toLocaleLowerCase().trim() === name).length === 1;
  return orders.filter(order => order.customerId === customer.id ||
    (uniqueName && !order.customerId && order.customer.toLocaleLowerCase().trim() === name));
}
export const cash = (lkr: number) => new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR", minimumFractionDigits: 2 }).format(lkr);
