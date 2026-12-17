import { beforeEach, describe, expect, it } from "vitest";

import { freshShop, shop } from "./test-shop";
import type { EditLine, OrderInput } from "@/shared/api/types";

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

const product = async () => (await shop.fetchCatalog()).products.find((p) => p.id === "amal")!;
const orderNo = async (no: number) => (await shop.listOrders()).find((o) => o.order_no === no)!;
const change = async (no: number, items: EditLine[], delivery = 100) => {
  const o = await orderNo(no);
  await shop.saveOrder({ id: o.id, revision: o.revision ?? 0 }, input(items, { delivery }));
  return orderNo(no);
};

beforeEach(async () => {
  await freshShop();
  const { id, ...values } = await product();
  await shop.saveProduct(id, { ...values, stock: { "M|Sage": 30, "L|Sage": 4 } }, null);
});

describe("Orders written by the shop", () => {
  it("takes a large phone order once, even if sent twice", async () => {
    const form = input([amal("M", 25)], { ref: "form-1" });
    const [a, b] = await Promise.all([shop.saveOrder(null, form), shop.saveOrder(null, form)]);
    expect(a).toBe(b);
    expect(await orderNo(a)).toMatchObject({ status: "confirmed", total: 25 * 3200 + 100 });
    expect((await product()).stock).toEqual({ "M|Sage": 5, "L|Sage": 4 });
  });

  it("moves stock when items change, keeps the old price and records it", async () => {
    const no = await shop.saveOrder(null, input([amal("M", 2)]));
    const { id, ...values } = await product();
    await shop.saveProduct(id, { ...values, price: 3500 }, null);

    const line = (await orderNo(no)).order_items[0]!;
    const after = await change(no, [amal("L", 3, line.id), amal("M", 1)], 200);
    expect(after.order_items.map((i) => i.price)).toEqual([3200, 3500]);
    expect(after.total).toBe(3 * 3200 + 3500 + 200);
    expect(after.admin_note).toContain("Total was Rs. 6500");
    expect((await product()).stock).toEqual({ "M|Sage": 29, "L|Sage": 1 });
  });

  it("changes nothing when the edit cannot be done", async () => {
    const no = await shop.saveOrder(null, input([amal("M", 2)]));
    const before = await orderNo(no);
    const line = before.order_items[0]!;
    const tryEdit = (revision: number, items: EditLine[]) =>
      shop.saveOrder({ id: before.id, revision }, input(items));

    await expect(tryEdit(0, [amal("L", 9, line.id)])).rejects.toThrow(/Only 4/);
    await expect(tryEdit(5, [amal("M", 1, line.id)])).rejects.toThrow(/Someone else/);
    await expect(tryEdit(0, [amal("M", 1, 999)])).rejects.toThrow(/Someone else/);
    await expect(tryEdit(0, [])).rejects.toThrow(/between 1 and 30/);
    expect(await orderNo(no)).toEqual(before);
    expect((await product()).stock).toEqual({ "M|Sage": 28, "L|Sage": 4 });

    await shop.setOrderStatus(before.id, "shipped");
    await expect(tryEdit(0, [amal("M", 1, line.id)])).rejects.toThrow(/before it is sent/);
  });

  it("leaves prices and stock alone when only the address changes", async () => {
    const no = await shop.saveOrder(null, input([amal("M", 2)]));
    const before = await orderNo(no);
    const line = before.order_items[0]!;
    await shop.saveOrder(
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
    const request = async () => (await shop.listRequests()).find((r) => r.request_no === 501)!;
    const { id, phone } = await request();
    await shop.updateRequest(id, { quoted_price: 9000, admin_note: "secret" });
    expect((await shop.trackRequest(501, phone))!.price).toBeNull();

    await shop.updateRequest(id, { status: "quoted" });
    const seen = (await shop.trackRequest(501, phone))!;
    expect(seen.price).toBe(9000);
    expect(Object.keys(seen)).not.toContain("admin_note");
    expect(await shop.trackRequest(501, "03999999999")).toBeNull();
  });
});
