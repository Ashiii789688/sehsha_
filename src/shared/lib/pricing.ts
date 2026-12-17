import { slotOf, type Category, type LookSlot } from "@/shared/data/categories";
import type { Product } from "@/shared/data/products";

export interface Settings {
  deliveryCharge: number;
  /** Percent off one complete look (LOOK_PIECES or more different pieces). 0 = off. */
  lookDiscount: number;
}

export const defaultSettings: Settings = { deliveryCharge: 250, lookDiscount: 10 };
export const LOOK_PIECES = 3;

export const variantKey = (size: string, color: string) => `${size}|${color}`;

/** Pieces available for one size and colour. Infinity when stock is not counted. */
export function available(product: Product, size: string, color: string) {
  if (!product.inStock) return 0;
  return product.stock ? (product.stock[variantKey(size, color)] ?? 0) : Infinity;
}

/** Whether the product is still made in this size and colour. */
export const hasVariant = (p: Product, size: string, color: string) =>
  (p.sizes.length ? p.sizes.includes(size) : !size) &&
  (p.colors.length ? p.colors.some((c) => c.name === color) : !color);

export const soldOut = (p: Product) =>
  !p.inStock || (!!p.stock && Object.values(p.stock).every((n) => n <= 0));

/** The two ways to make a look: with a full outfit, or with a top and bottom. */
const looks: LookSlot[][] = [
  ["outfit", "bag", "jewellery", "extra"],
  ["top", "bottom", "bag", "jewellery", "extra"],
];

/** The order total. The server uses this same function, so a price cannot be faked. */
export function quote(
  items: { product: Product; quantity: number }[],
  categories: Category[],
  settings: Settings,
) {
  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

  // The discount covers one piece of each kind (the dearest), never the whole cart.
  const dearest = new Map<LookSlot, number>();
  for (const { product } of items) {
    const slot = slotOf(categories, product.category);
    if (slot) dearest.set(slot, Math.max(dearest.get(slot) ?? 0, product.price));
  }
  const options = looks.map((slots) => slots.flatMap((slot) => dearest.get(slot) ?? []));
  const lookTotal = Math.max(
    0,
    ...options
      .filter((prices) => prices.length >= LOOK_PIECES)
      .map((prices) => prices.reduce((sum, price) => sum + price, 0)),
  );

  const discount = Math.round((lookTotal * settings.lookDiscount) / 100);
  const delivery = items.length ? settings.deliveryCharge : 0;
  return {
    subtotal,
    discount,
    delivery,
    total: subtotal - discount + delivery,
    /** How many different pieces of a look are in the cart. */
    slots: Math.max(0, ...options.map((prices) => prices.length)),
  };
}
