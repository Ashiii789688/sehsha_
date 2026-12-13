import type { EditLine, Order } from "@/shared/backend/types";
import type { Category } from "@/shared/data/categories";
import type { Product } from "@/shared/data/products";
import { quote, type Settings } from "./pricing";

// An order the shop writes or changes itself. The database function save_order repeats these.

type Item = Order["order_items"][number];

/** Joins each line with its product. A line already on the order keeps its name and price. */
export function orderLines(lines: EditLine[], before: Item[], products: Product[]) {
  return lines.map((line) => {
    const kept = before.find((i) => i.id === line.itemId);
    const productId = kept ? kept.product_id : line.productId;
    const product = products.find((p) => p.id === productId);
    return {
      line,
      kept,
      product,
      name: kept?.name ?? product?.name ?? "",
      price: kept?.price ?? product?.price ?? 0,
    };
  });
}

/** True when no item was added, removed or altered. */
export const sameItems = (lines: EditLine[], before: Item[]) =>
  lines.length === before.length &&
  lines.every((line) =>
    before.some(
      (i) =>
        i.id === line.itemId &&
        i.size === line.size &&
        i.color === line.color &&
        i.quantity === line.quantity,
    ),
  );

export function orderTotals(
  lines: EditLine[],
  order: Order | null,
  shop: { products: Product[]; categories: Category[]; settings: Settings },
  delivery: number,
) {
  // Untouched items keep what was agreed, even if the discount setting has changed since.
  if (order && sameItems(lines, order.order_items)) {
    const { subtotal, discount } = order;
    return { subtotal, discount, delivery, total: subtotal - discount + delivery };
  }
  const priced = orderLines(lines, order?.order_items ?? [], shop.products);
  const subtotal = priced.reduce((sum, p) => sum + p.price * p.line.quantity, 0);
  const { discount } = quote(
    priced.flatMap((p) =>
      p.product ? [{ product: { ...p.product, price: p.price }, quantity: p.line.quantity }] : [],
    ),
    shop.categories,
    shop.settings,
  );
  return { subtotal, discount, delivery, total: subtotal - discount + delivery };
}
