import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockBackend, MOCK_LOGIN, resetMockData } from "@/shared/backend/mock";
import type { EditLine, OrderInput } from "@/shared/backend/types";

const customer = {
  name: "Phone Buyer",
  phone: "03400000088",
  city: "Bhakkar",
  address: "House 9, Street 9",
  notes: "",
};
const amal = (size: string, quantity: number, itemId?: number): EditLine => ({
  productId: "amal",
  size,
  color: "Sage",
  quantity,
  ...(itemId ? { itemId } : {}),
});
const input = (items: EditLine[], over: Partial<OrderInput> = {}): OrderInput => ({
  customer,
  items,
  delivery: 100,
  ...over,
});

const product = async () =>
  (await mockBackend.fetchCatalog()).products.find((p) => p.id === "amal")!;
const orderNo = async (no: number) =>
  (await mockBackend.listOrders()).find((o) => o.order_no === no)!;
const change = async (no: number, items: EditLine[], delivery = 100) => {
  const o = await orderNo(no);
  await mockBackend.saveOrder({ id: o.id, revision: o.revision ?? 0 }, input(items, { delivery }));
  return orderNo(no);
};

beforeEach(async () => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
  resetMockData();
  await mockBackend.signIn(MOCK_LOGIN.email, MOCK_LOGIN.password);
  const { id, ...values } = await product();
  await mockBackend.saveProduct(id, { ...values, stock: { "M|Sage": 30, "L|Sage": 4 } }, null);
});

describe("Orders written by the shop", () => {
  it("takes a large phone order once, even if sent twice", async () => {
    const form = input([amal("M", 25)], { ref: "form-1" });
    const [a, b] = await Promise.all([
      mockBackend.saveOrder(null, form),
      mockBackend.saveOrder(null, form),
    ]);
    expect(a).toBe(b);
    expect(await orderNo(a)).toMatchObject({ status: "confirmed", total: 25 * 3200 + 100 });
    expect((await product()).stock).toEqual({ "M|Sage": 5, "L|Sage": 4 });
  });

  it("moves stock when items change, keeps the old price and records it", async () => {
    const no = await mockBackend.saveOrder(null, input([amal("M", 2)]));
    const { id, ...values } = await product();
    await mockBackend.saveProduct(id, { ...values, price: 3500 }, null);

    const line = (await orderNo(no)).order_items[0]!;
    const after = await change(no, [amal("L", 3, line.id), amal("M", 1)], 200);
    expect(after.order_items.map((i) => i.price)).toEqual([3200, 3500]);
    expect(after.total).toBe(3 * 3200 + 3500 + 200);
    expect(after.admin_note).toContain("Total was Rs. 6500");
    expect((await product()).stock).toEqual({ "M|Sage": 29, "L|Sage": 1 });
  });

  it("changes nothing when the edit cannot be done", async () => {
    const no = await mockBackend.saveOrder(null, input([amal("M", 2)]));
    const before = await orderNo(no);
    const line = before.order_items[0]!;
    const tryEdit = (revision: number, items: EditLine[]) =>
      mockBackend.saveOrder({ id: before.id, revision }, input(items));

    await expect(tryEdit(0, [amal("L", 9, line.id)])).rejects.toThrow(/Only 4/);
    await expect(tryEdit(5, [amal("M", 1, line.id)])).rejects.toThrow(/Someone else/);
    await expect(tryEdit(0, [amal("M", 1, 999)])).rejects.toThrow(/Someone else/);
    await expect(tryEdit(0, [])).rejects.toThrow(/between 1 and 30/);
    expect(await orderNo(no)).toEqual(before);
    expect((await product()).stock).toEqual({ "M|Sage": 28, "L|Sage": 4 });

    await mockBackend.setOrderStatus(before.id, "shipped");
    await expect(tryEdit(0, [amal("M", 1, line.id)])).rejects.toThrow(/before it is sent/);
  });

  it("leaves prices and stock alone when only the address changes", async () => {
    const no = await mockBackend.saveOrder(null, input([amal("M", 2)]));
    const before = await orderNo(no);
    const line = before.order_items[0]!;
    await mockBackend.saveOrder(
      { id: before.id, revision: 0 },
      input([amal("M", 2, line.id)], {
        customer: { ...customer, address: "New house, new street" },
      }),
    );
    const after = await orderNo(no);
    expect(after).toMatchObject({ address: "New house, new street", total: before.total });
    expect(after.admin_note).toBe("");
    expect((await product()).stock).toEqual({ "M|Sage": 28, "L|Sage": 4 });
  });
});

describe("Checking a custom request", () => {
  it("shows the price only once it has been sent, and nothing private", async () => {
    const request = async () =>
      (await mockBackend.listRequests()).find((r) => r.request_no === 501)!;
    const { id, phone } = await request();
    await mockBackend.updateRequest(id, { quoted_price: 9000, admin_note: "secret" });
    expect((await mockBackend.trackRequest(501, phone))!.price).toBeNull();

    await mockBackend.updateRequest(id, { status: "quoted" });
    const seen = (await mockBackend.trackRequest(501, phone))!;
    expect(seen.price).toBe(9000);
    expect(Object.keys(seen)).not.toContain("admin_note");
    expect(await mockBackend.trackRequest(501, "03999999999")).toBeNull();
  });
});
