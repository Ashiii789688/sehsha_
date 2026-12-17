import type { Product } from "@/shared/data/products";
import { hasVariant, variantKey } from "@/shared/lib/pricing";
import { selectProducts } from "./catalog";
import type { Db } from "./db";

/**
 * Locks products until the transaction ends, so two buyers cannot both get the last piece.
 * Always locked in the same order, so two carts cannot block each other.
 */
export async function lockProducts(tx: Db, ids: (string | null)[]) {
  await tx.query(
    `select id from public.products
     where id in (select jsonb_array_elements_text($1::text::jsonb))
     order by id for update`,
    [JSON.stringify(ids.filter(Boolean))],
  );
}

export async function lockProduct(tx: Db, id: string | null) {
  const [product] = await tx.query<Product>(`${selectProducts} where id = $1 for update`, [id]);
  return product;
}

/** Takes pieces from counted stock (-1) or puts them back (+1). */
export async function moveStock(
  tx: Db,
  items: { product_id: string | null; size: string; color: string; quantity: number }[],
  direction: 1 | -1,
) {
  for (const item of items) {
    const product = await lockProduct(tx, item.product_id);
    if (!product?.stock) continue;
    // A size or colour the product no longer has is not brought back.
    if (direction > 0 && !hasVariant(product, item.size, item.color)) continue;
    const key = variantKey(item.size, item.color);
    const stock = {
      ...product.stock,
      [key]: (product.stock[key] ?? 0) + direction * item.quantity,
    };
    await tx.query("update public.products set stock = $2::text::jsonb where id = $1", [
      product.id,
      JSON.stringify(stock),
    ]);
  }
}
