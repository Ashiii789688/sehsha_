import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockBackend, MOCK_LOGIN, resetMockData } from "@/shared/backend/mock";
import { priceChanged } from "@/shared/backend/types";
import { seedCategories } from "@/shared/data/categories";
import { demoProducts } from "@/shared/data/products";
import { normalPhone } from "@/shared/lib/phone";
import { toEnglishDigits } from "@/shared/lib/digits";
import { productProblem } from "@/shared/lib/product-rules";
import { defaultSettings, quote } from "@/shared/lib/pricing";
import { mergeStock, pruneStock, renameStock } from "@/shared/lib/stock";
import { addLine, priceCart } from "@/shop/lib/cart";
import { checkoutSchema } from "@/shop/lib/validation";

const product = (id: string) => demoProducts.find((p) => p.id === id)!;
const item = (id: string, quantity = 1) => ({ product: product(id), quantity });
const line = (id: string, quantity = 1) => {
  const p = product(id);
  return { productId: id, size: p.sizes[0] ?? "", color: p.colors[0]?.name ?? "", quantity };
};
const customer = {
  name: "Ayesha",
  phone: "0300 1234567",
  city: "Lahore",
  address: "House 1, Street 2, Block C",
  notes: "",
};

beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
  resetMockData();
});

describe("Phone numbers", () => {
  it("treats every spelling of one number as the same", () => {
    for (const spelling of [
      "03001234567",
      "0300-123 4567",
      "+92 300 1234567",
      "0092 300 1234567",
      "923001234567",
    ]) {
      expect(normalPhone(spelling), spelling).toBe("03001234567");
    }
  });

  it("refuses what is not a phone number", () => {
    for (const bad of ["", "abc", "123", "0300123456789012345", "<script>"]) {
      expect(normalPhone(bad), bad).toBe("");
    }
  });
});

describe("Look discount", () => {
  it("is not given on extra pieces of the same cart", () => {
    const one = quote([item("sahar"), item("mina"), item("rida")], seedCategories, defaultSettings);
    const many = quote(
      [item("sahar", 5), item("mina"), item("rida")],
      seedCategories,
      defaultSettings,
    );
    expect(many.discount).toBe(one.discount);
  });
});

describe("Cart", () => {
  it("never grows past the stock, however often Add is pressed", () => {
    let lines = [line("sahar")];
    for (let i = 0; i < 30; i++) lines = addLine(lines, line("sahar"), 4);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.quantity).toBe(4);
  });

  it("says when the shop has fewer than the cart holds", () => {
    const sahar = {
      ...product("sahar"),
      stock: { [`${line("sahar").size}|${line("sahar").color}`]: 1 },
    };
    expect(priceCart([line("sahar", 3)], [sahar]).short).toBe(true);
  });
});

describe("Stock editing", () => {
  it("does not bring back pieces sold while the form was open", () => {
    expect(mergeStock({ "M|Black": 3 }, { "M|Black": 5 }, { "M|Black": 5 })).toEqual({
      "M|Black": 3,
    });
    // Two more arrived while one was being sold.
    expect(mergeStock({ "M|Black": 4 }, { "M|Black": 5 }, { "M|Black": 7 })).toEqual({
      "M|Black": 6,
    });
  });

  it("moves counts to a colour's new name and drops removed sizes", () => {
    expect(renameStock({ "M|Black": 2 }, [{ from: "Black", to: "Jet" }])).toEqual({ "M|Jet": 2 });
    // Two colours swapping names keep their own counts.
    const swap = [
      { from: "Black", to: "Beige" },
      { from: "Beige", to: "Black" },
    ];
    expect(renameStock({ "M|Black": 1, "M|Beige": 9 }, swap)).toEqual({
      "M|Beige": 1,
      "M|Black": 9,
    });
    expect(pruneStock({ "M|Jet": 2, "XL|Jet": 9 }, ["M"], ["Jet"])).toEqual({ "M|Jet": 2 });
  });
});

describe("Product and number rules", () => {
  it("reads Urdu and Arabic digits", () => {
    expect(toEnglishDigits("۰۳۱۱ ٤٥٦")).toBe("0311 456");
    expect(normalPhone("۰۳۱۱۱۱۱۱۱۱۱")).toBe("03111111111");
  });

  it("refuses repeated sizes or colours and prices that make no sense", () => {
    const good = {
      price: 100,
      oldPrice: 150,
      sizes: ["M"],
      colors: [{ name: "Tan", hex: "#000" }],
    };
    expect(productProblem(good)).toBe("");
    expect(productProblem({ ...good, sizes: ["M", "m"] })).toMatch(/twice/);
    expect(productProblem({ ...good, colors: [...good.colors, ...good.colors] })).toMatch(/twice/);
    expect(productProblem({ ...good, oldPrice: 100 })).toMatch(/higher/);
    expect(productProblem({ ...good, price: 2_000_000_000 })).toMatch(/at most/);
  });

  it("keeps stock right when a renamed or removed colour's order is cancelled", async () => {
    await mockBackend.signIn(MOCK_LOGIN.email, MOCK_LOGIN.password);
    const rida = async () =>
      (await mockBackend.fetchCatalog()).products.find((p) => p.id === "rida")!;
    const save = async (name: string, stock: number, renames: { from: string; to: string }[]) => {
      const { id, ...values } = await rida();
      await mockBackend.saveProduct(
        id,
        { ...values, colors: [{ name, hex: "#c9a86a" }], stock: { [`|${name}`]: stock } },
        null,
        // What the form opened with: still under the old name.
        { [`|${renames[0]?.from ?? name}`]: stock },
        renames,
      );
    };
    await save("Gold", 5, []);
    const no = await mockBackend.placeOrder(customer, [line("rida", 2)]);
    await save("Golden", 3, [{ from: "Gold", to: "Golden" }]);
    const order = (await mockBackend.listOrders()).find((o) => o.order_no === no)!;
    expect(order.order_items[0]!.color).toBe("Golden");
    await mockBackend.setOrderStatus(order.id, "cancelled");
    expect((await rida()).stock).toEqual({ "|Golden": 5 });

    // Removed altogether (not renamed): nothing is put under a colour that does not exist.
    const second = await mockBackend.placeOrder(customer, [{ ...line("rida"), color: "Golden" }]);
    await save("Silver", 4, []);
    const gone = (await mockBackend.listOrders()).find((o) => o.order_no === second)!;
    await mockBackend.setOrderStatus(gone.id, "cancelled");
    expect((await rida()).stock).toEqual({ "|Silver": 4 });
  });
});

describe("Checkout rules (mock data)", () => {
  it("makes one order from a double submit", async () => {
    const check = { ref: "same-ref" };
    const [a, b] = await Promise.all([
      mockBackend.placeOrder(customer, [line("sahar")], check),
      mockBackend.placeOrder(customer, [line("sahar")], check),
    ]);
    expect(a).toBe(b);
    await mockBackend.signIn(MOCK_LOGIN.email, MOCK_LOGIN.password);
    expect((await mockBackend.listOrders()).filter((o) => o.order_no === a)).toHaveLength(1);
  });

  it("limits waiting orders for one phone, however it is written", async () => {
    for (const phone of ["03001234567", "+92 300 1234567", "0300-1234567"]) {
      await mockBackend.placeOrder({ ...customer, phone }, [line("rida")]);
    }
    await expect(
      mockBackend.placeOrder({ ...customer, phone: "923001234567" }, [line("rida")]),
    ).rejects.toThrow(/orders waiting/);
  });

  it("refuses a total that is no longer true, and bad quantities", async () => {
    await expect(mockBackend.placeOrder(customer, [line("sahar")], { total: 1 })).rejects.toThrow(
      priceChanged,
    );
    for (const quantity of [0, -1, 1.5, 11, Number.NaN]) {
      await expect(mockBackend.placeOrder(customer, [line("sahar", quantity)])).rejects.toThrow();
    }
    // Two lines of the same thing count together.
    await expect(
      mockBackend.placeOrder(customer, [line("sahar", 6), line("sahar", 6)]),
    ).rejects.toThrow();
  });

  it("refuses a needed-by date in the past", async () => {
    await expect(
      mockBackend.submitCustomRequest(
        {
          name: "A",
          phone: "03001234567",
          garment: "Abaya",
          fabric: "Nida",
          color: "Black",
          measurements: {},
          city: "Lahore",
          neededBy: "2000-01-01",
          notes: "",
        },
        null,
      ),
    ).rejects.toThrow(/past/);
  });

  it("does not let a huge or empty form through", () => {
    const bad = (over: object) => checkoutSchema.safeParse({ ...customer, ...over }).success;
    expect(bad({})).toBe(true);
    expect(bad({ name: "   " })).toBe(false);
    expect(bad({ name: "x".repeat(5000) })).toBe(false);
    expect(bad({ address: "x".repeat(5000) })).toBe(false);
    expect(bad({ phone: "hello" })).toBe(false);
  });
});
