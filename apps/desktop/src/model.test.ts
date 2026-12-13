import { describe, expect, it } from "vitest";
import { empty, metrics, type Snapshot } from "./model";
describe("dashboard metrics", () => {
  const now = new Date(2026, 11, 13, 15);
  it("reports zero for a fresh database", () => {
    const m = metrics(empty, now);
    expect([
      m.today,
      m.pending,
      m.active,
      m.completed,
      m.dailyRevenue,
      m.monthlyRevenue,
    ]).toEqual([0, 0, 0, 0, 0, 0]);
  });
  it("uses payments and local calendar boundaries, excludes future records", () => {
    const paidAt = (day: number, hour = 12) =>
      new Date(2026, 11, day, hour).toISOString();
    const data: Snapshot = {
      ...empty,
      payments: [
        { id: "1", orderId: "a", amount: 100, paidAt: paidAt(13, 0) },
        { id: "2", orderId: "a", amount: 200, paidAt: paidAt(12) },
        { id: "3", orderId: "a", amount: 900, paidAt: paidAt(14) },
      ],
      orders: [
        {
          id: "a",
          customer: "A",
          service: "Bills",
          quantity: 1,
          total: 9999,
          status: "Awaiting Operator Approval",
          createdAt: paidAt(13),
        },
      ],
      jobs: [{ id: "j", orderId: "a", status: "submitted" }],
    };
    const m = metrics(data, now);
    expect(m.dailyRevenue).toBe(100);
    expect(m.monthlyRevenue).toBe(300);
    expect(m.chart.reduce((s, d) => s + d.value, 0)).toBe(300);
    expect(m.today).toBe(1);
    expect(m.pending).toBe(1);
    expect(m.active).toBe(1);
    expect(m.completed).toBe(0);
  });
});
