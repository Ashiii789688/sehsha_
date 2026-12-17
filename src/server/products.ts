import type { ProductInput } from "@/shared/api/types";
import { productProblem } from "@/shared/lib/product-rules";
import { mergeStock, renameStock, type ColorRename } from "@/shared/lib/stock";
import { changeOne, db } from "./db";
import { dbCode, fail } from "./errors";
import { lockProduct } from "./stock";
import { uploadProductImage } from "./storage";

export interface SaveProduct {
  values: ProductInput;
  /** The stock when the form was opened: only the admin's change to it is saved. */
  openedStock?: ProductInput["stock"] | undefined;
  /** Colours renamed in the form: their stock and open orders take the new name. */
  renames: ColorRename[];
  photo: Blob | null;
  adminToken: string;
}

/** `id` null adds a new product. */
export async function saveProduct(id: string | null, input: SaveProduct) {
  const { values, openedStock, renames, photo, adminToken } = input;
  const problem = productProblem(values);
  if (problem) fail(problem);
  const name = values.name.trim();
  if (!name || name.length > 120) fail("Please enter a name.");
  const image = photo ? await uploadProductImage(photo, adminToken) : values.image;
  if (!image) fail("Please choose a photo.");

  const columns = [
    name,
    values.category,
    values.price,
    values.oldPrice,
    values.badge,
    JSON.stringify(values.colors),
    JSON.stringify(values.sizes),
    values.fabric,
    image,
    values.description,
    values.inStock,
  ];
  // The sizes arrive as a JSON list and are stored as a database array.
  const sizes = "array(select jsonb_array_elements_text($7::text::jsonb))";
  const json = (stock: ProductInput["stock"]) => (stock ? JSON.stringify(stock) : null);

  try {
    await db().transaction(async (tx) => {
      if (!id) {
        await tx.query(
          `insert into public.products
             (name, category_id, price, old_price, badge, colors, sizes, fabric, image_url,
              description, in_stock, stock)
           values ($1, $2, $3, $4, $5, $6::text::jsonb, ${sizes}, $8, $9, $10, $11,
                   $12::text::jsonb)`,
          [...columns, json(values.stock)],
        );
        return;
      }
      const old = await lockProduct(tx, id);
      if (!old) return fail("That product has been deleted.");
      // Pieces sold while the form was open must not come back.
      const stock =
        openedStock === undefined
          ? values.stock
          : mergeStock(
              renameStock(old.stock, renames),
              renameStock(openedStock, renames),
              values.stock,
            );
      await tx.query(
        `update public.products
         set name = $1, category_id = $2, price = $3, old_price = $4, badge = $5,
             colors = $6::text::jsonb, sizes = ${sizes}, fabric = $8, image_url = $9,
             description = $10, in_stock = $11, stock = $12::text::jsonb
         where id = $13`,
        [...columns, json(stock), id],
      );
      // Orders that can still be sent or returned follow the new colour name.
      if (renames.length) {
        await tx.query(
          `update public.order_items i set color = r."to"
           from jsonb_to_recordset($2::text::jsonb) as r("from" text, "to" text), public.orders o
           where i.product_id = $1 and i.color = r."from" and o.id = i.order_id
             and o.status not in ('cancelled', 'returned')`,
          [id, JSON.stringify(renames)],
        );
      }
    });
  } catch (error) {
    // 23503 = the chosen category is gone
    if (dbCode(error) === "23503") fail("That category no longer exists. Please choose another.");
    throw error;
  }
}

/** Old orders keep their own copy of the name and price. */
export const removeProduct = (id: string) =>
  changeOne(
    "delete from public.products where id = $1",
    [id],
    "That product has already been deleted.",
  );
