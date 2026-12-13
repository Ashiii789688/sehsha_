import type { Product } from "@/shared/data/products";
import { variantKey } from "./pricing";

type Stock = Product["stock"];

/**
 * Saving a product must not bring back pieces sold while the form was open. So the admin's
 * *change* (edited minus what the form opened with) is applied to the stock as it is now.
 */
export function mergeStock(current: Stock, opened: Stock, edited: Stock): Stock {
  if (!edited || !current) return edited;
  return Object.fromEntries(
    Object.entries(edited).map(([key, value]) => {
      const now = current[key];
      return [key, now === undefined ? value : Math.max(0, now + value - (opened?.[key] ?? 0))];
    }),
  );
}

export interface ColorRename {
  from: string;
  to: string;
}

/**
 * Moves counts to new keys, all at once so two colours can swap names. `colors` maps an old
 * colour to its new one; a count already under a new name makes way for the renamed one.
 */
export function renameStock(stock: Stock, renames: ColorRename[]): Stock {
  if (!stock || !renames.length) return stock;
  const to = new Map(renames.map((r) => [r.from, r.to]));
  const taken = new Set(to.values());
  return Object.fromEntries(
    Object.entries(stock).flatMap(([key, count]) => {
      const [size = "", color = ""] = key.split("|");
      const next = to.get(color);
      if (next !== undefined) return [[variantKey(size, next), count]];
      return taken.has(color) ? [] : [[key, count]];
    }),
  );
}

/** Drops counts for sizes and colours the product no longer has. */
export function pruneStock(stock: Stock, sizes: string[], colors: string[]): Stock {
  if (!stock) return null;
  const keys = new Set(
    (sizes.length ? sizes : [""]).flatMap((size) =>
      (colors.length ? colors : [""]).map((color) => variantKey(size, color)),
    ),
  );
  return Object.fromEntries(Object.entries(stock).filter(([key]) => keys.has(key)));
}
