import type { OrderLine } from "@/shared/backend/types";
import type { Product } from "@/shared/data/products";
import { MAX_QUANTITY } from "@/shared/lib/limits";
import { available } from "@/shared/lib/pricing";

export { MAX_QUANTITY };

/** Only ids and choices are stored. Prices always come from the current catalogue. */
export type CartLine = OrderLine;

export const lineKey = (l: Pick<CartLine, "productId" | "size" | "color">) =>
  `${l.productId}|${l.size}|${l.color}`;

const clamp = (n: number, max = MAX_QUANTITY) => Math.min(max, Math.max(1, Math.trunc(n)));

/** `max` is how many the shop has left: the cart never asks for more. */
export function addLine(lines: CartLine[], line: CartLine, max = MAX_QUANTITY): CartLine[] {
  const limit = Math.min(MAX_QUANTITY, max);
  if (limit < 1) return lines;
  const key = lineKey(line);
  if (!lines.some((l) => lineKey(l) === key)) {
    return [...lines, { ...line, quantity: clamp(line.quantity, limit) }];
  }
  return lines.map((l) =>
    lineKey(l) === key ? { ...l, quantity: clamp(l.quantity + line.quantity, limit) } : l,
  );
}

export const setQuantity = (lines: CartLine[], key: string, quantity: number) =>
  lines.map((l) => (lineKey(l) === key ? { ...l, quantity: clamp(quantity) } : l));

export const removeLine = (lines: CartLine[], key: string) =>
  lines.filter((l) => lineKey(l) !== key);

/**
 * Joins cart lines with the catalogue, dropping items that were deleted or taken off sale.
 * `left` shows when stock has fallen below what is in the cart.
 */
export function priceCart(lines: CartLine[], products: Product[]) {
  const items = lines.flatMap((line) => {
    const product = products.find((p) => p.id === line.productId && p.inStock);
    if (!product) return [];
    const left = available(product, line.size, line.color);
    return [{ ...line, product, left, lineTotal: product.price * line.quantity }];
  });
  return {
    items,
    total: items.reduce((sum, i) => sum + i.lineTotal, 0),
    unavailable: lines.length - items.length,
    /** True when some line asks for more than is left. */
    short: items.some((i) => i.quantity > i.left),
  };
}

export const isCart = (v: unknown): v is CartLine[] =>
  Array.isArray(v) &&
  v.every(
    (l) =>
      typeof l?.productId === "string" &&
      typeof l.size === "string" &&
      typeof l.color === "string" &&
      Number.isInteger(l.quantity),
  );
