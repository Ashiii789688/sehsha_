import { describe, expect, it } from "vitest";

import { csvCell } from "@/admin/export";
import { freshShop, shop } from "./test-shop";
import type { Catalog } from "@/shared/api/types";
import { inCategory, seedCategories } from "@/shared/data/categories";
import { defaultContent } from "@/shared/data/content";
import { demoProducts } from "@/shared/data/products";
import { available, defaultSettings, quote, soldOut } from "@/shared/lib/pricing";
import { lookPieces, randomLook, toggleInLook } from "@/shop/lib/look";

const catalog: Catalog = {
  products: demoProducts,
  categories: seedCategories,
  settings: defaultSettings,
  content: defaultContent,
};
const item = (id: string) => ({ product: demoProducts.find((p) => p.id === id)!, quantity: 1 });

describe("Categories", () => {
  it("counts a subcategory as part of its parent", () => {
    expect(inCategory(seedCategories, "handbags", "accessories")).toBe(true);
    expect(inCategory(seedCategories, "tops", "accessories")).toBe(false);
  });
});

describe("Pricing", () => {
  it("discounts only a look with three different kinds of piece", () => {
    const two = quote([item("sahar"), item("mina")], seedCategories, defaultSettings);
    expect(two.discount).toBe(0);
    const three = quote(
      [item("sahar"), item("mina"), item("rida")],
      seedCategories,
      defaultSettings,
    );
    expect(three).toMatchObject({ subtotal: 14200, discount: 1420, delivery: 250, total: 13030 });
  });

  it("reads stock per size and colour", () => {
    const counted = { ...item("sahar").product, stock: { "M|Black": 1 } };
    expect(available(counted, "M", "Black")).toBe(1);
    expect(available(counted, "L", "Black")).toBe(0);
    expect(soldOut({ ...counted, stock: { "M|Black": 0 } })).toBe(true);
  });
});

describe("Build Your Look", () => {
  it("swaps a top and bottom for a full outfit", () => {
    expect(lookPieces(["amal", "hana", "sahar"], catalog).map((p) => p.product.id)).toEqual([
      "sahar",
    ]);
  });

  it("keeps one piece per position and toggles it off", () => {
    const bag = item("noor").product;
    expect(toggleInLook(["mina"], bag, catalog)).toEqual(["noor"]);
    expect(toggleInLook(["noor"], bag, catalog)).toEqual([]);
  });

  it("surprises with a complete look", () => {
    expect(lookPieces(randomLook(catalog), catalog).length).toBeGreaterThanOrEqual(3);
  });
});

describe("Order export", () => {
  it("stops customer text from running as a spreadsheet formula", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(-10)).toBe('"-10"');
  });
});

describe("Customer queries", () => {
  it("goes back and forth between customer and shop", async () => {
    await freshShop();
    const phone = "03221112222";
    const no = await shop.askQuery({ name: "Test", phone, about: "", text: "Hello?" });
    const id = (await shop.listQueries()).find((q) => q.query_no === no)!.id;

    await shop.replyAsShop(id, "Hi, how can we help?");
    expect((await shop.trackQuery(no, phone))!.status).toBe("answered");

    await shop.replyToQuery(no, phone, "About sizes");
    expect(await shop.trackQuery(no, phone)).toMatchObject({
      status: "open",
      messages: [{ from: "customer" }, { from: "shop" }, { from: "customer" }],
    });
    expect(await shop.trackQuery(no, "03999999999")).toBeNull();
    await expect(shop.replyToQuery(no, phone, "  ")).rejects.toThrow();
  });
});
