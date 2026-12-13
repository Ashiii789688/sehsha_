import type { Catalog, OrderLine } from "@/shared/backend/types";
import { lookSlots, slotOf, type LookSlot } from "@/shared/data/categories";
import type { Product } from "@/shared/data/products";
import { soldOut } from "@/shared/lib/pricing";
import { firstVariant } from "@/shared/lib/variant";

export type LookPiece = { slot: LookSlot; product: Product };

/** An outfit (abaya, dress, co-ord) is an alternative to a separate top and bottom. */
const clashes: Partial<Record<LookSlot, LookSlot[]>> = {
  outfit: ["top", "bottom"],
  top: ["outfit"],
  bottom: ["outfit"],
};

/** The chosen products, one per slot, in the order of `lookSlots`. */
export function lookPieces(ids: string[], { products, categories }: Catalog): LookPiece[] {
  const bySlot = new Map<LookSlot, Product>();
  for (const id of ids) {
    const product = products.find((p) => p.id === id);
    const slot = product && slotOf(categories, product.category);
    if (!product || !slot || soldOut(product)) continue;
    for (const other of clashes[slot] ?? []) bySlot.delete(other);
    bySlot.set(slot, product);
  }
  return lookSlots.flatMap(({ id }) => {
    const product = bySlot.get(id);
    return product ? [{ slot: id, product }] : [];
  });
}

/** Adds the product, or removes it if it is already part of the look. */
export function toggleInLook(ids: string[], product: Product, catalog: Catalog): string[] {
  const next = ids.includes(product.id)
    ? ids.filter((i) => i !== product.id)
    : [...ids, product.id];
  return lookPieces(next, catalog).map((p) => p.product.id);
}

export function randomLook(catalog: Catalog): string[] {
  const pick = (slot: LookSlot) => {
    const options = catalog.products.filter(
      (p) => slotOf(catalog.categories, p.category) === slot && !soldOut(p),
    );
    return options[Math.floor(Math.random() * options.length)]?.id;
  };
  const base = Math.random() < 0.7 ? [pick("outfit")] : [pick("top"), pick("bottom")];
  return [...base, pick("bag"), pick("jewellery")].filter((id): id is string => !!id);
}

export const toLine = (p: Product): OrderLine => ({
  productId: p.id,
  quantity: 1,
  ...firstVariant(p),
});
