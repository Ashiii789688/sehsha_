import { describe, expect, it } from "vitest";

import { demoProducts } from "@/shared/data/products";
import { addLine, isCart, lineKey, priceCart, setQuantity, type CartLine } from "@/shop/lib/cart";
import { checkoutSchema, customSchema } from "@/shop/lib/validation";
import { whatsappLink } from "@/shared/lib/whatsapp";

const line: CartLine = { productId: "sahar", size: "M", color: "Black", quantity: 1 };

describe("Cart", () => {
  it("merges the same choice and keeps different sizes apart", () => {
    const merged = addLine([line], line);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.quantity).toBe(2);
    expect(addLine(merged, { ...line, size: "L" })).toHaveLength(2);
  });

  it("keeps quantity between 1 and 10", () => {
    expect(setQuantity([line], lineKey(line), 99)[0]?.quantity).toBe(10);
    expect(setQuantity([line], lineKey(line), 0)[0]?.quantity).toBe(1);
  });

  it("totals current prices and drops missing or sold-out products", () => {
    const products = demoProducts.map((p) => (p.id === "layla" ? { ...p, inStock: false } : p));
    const result = priceCart(
      [
        { ...line, quantity: 2 },
        { ...line, productId: "layla" },
        { ...line, productId: "gone" },
      ],
      products,
    );
    expect(result.total).toBe(17000);
    expect(result.items).toHaveLength(1);
    expect(result.unavailable).toBe(2);
  });

  it("rejects damaged saved data", () => {
    expect(isCart([line])).toBe(true);
    expect(isCart([{ productId: "x" }])).toBe(false);
    expect(isCart("nonsense")).toBe(false);
  });
});

describe("Forms", () => {
  const order = {
    name: "Test Person",
    phone: "0300-1234567",
    city: "Bhakkar",
    address: "House 1, Street 2",
    notes: "",
  };

  it("cleans the phone number", () => {
    expect(checkoutSchema.parse(order).phone).toBe("03001234567");
    expect(checkoutSchema.safeParse({ ...order, phone: "123" }).success).toBe(false);
  });

  it("requires sensible measurements", () => {
    const custom = {
      ...order,
      garment: "Abaya",
      fabric: "Linen",
      color: "Black",
      neededBy: "",
      length: "54",
      bust: "36",
      shoulder: "15",
      sleeve: "23",
    };
    expect(customSchema.parse(custom).length).toBe(54);
    expect(customSchema.safeParse({ ...custom, length: "" }).success).toBe(false);
  });

  it("builds a WhatsApp link from a local number", () => {
    expect(whatsappLink("0300 1234567")).toBe("https://wa.me/923001234567");
  });
});
