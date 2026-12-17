import type { Catalog } from "@/shared/api/types";
import type { Category } from "@/shared/data/categories";
import { withDefaults, type SiteContent } from "@/shared/data/content";
import type { Product } from "@/shared/data/products";
import { defaultSettings } from "@/shared/lib/pricing";
import { db, type Db } from "./db";

// What every shop page needs: products, categories, settings and the page words.

export const selectProducts = `
  select id, name, category_id as category, price, old_price as "oldPrice", badge, colors, sizes,
         fabric, image_url as image, description, in_stock as "inStock", stock
  from public.products`;

export const readProducts = (from: Db) =>
  from.query<Product>(`${selectProducts} order by created_at, id`);

/** The part of the catalog that prices an order: categories, delivery charge and discount. */
export async function readPricing(from: Db) {
  const categories = await from.query<Category>(
    `select id, name, parent_id as "parentId", slot, sort from public.categories`,
  );
  const [row] = await from.query<{ delivery_charge: number; look_discount: number }>(
    "select delivery_charge, look_discount from public.settings where id = 1",
  );
  const settings = row
    ? { deliveryCharge: row.delivery_charge, lookDiscount: row.look_discount }
    : defaultSettings;
  return { categories, settings };
}

async function readContent(from: Db) {
  const [row] = await from.query<{ content: Partial<SiteContent> }>(
    "select content from public.settings where id = 1",
  );
  return withDefaults(row?.content);
}

export async function getCatalog(): Promise<Catalog> {
  const [products, pricing, content] = await Promise.all([
    readProducts(db()),
    readPricing(db()),
    readContent(db()),
  ]);
  return { products, ...pricing, content };
}
