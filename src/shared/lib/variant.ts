import type { Product } from "@/shared/data/products";
import { available } from "@/shared/lib/pricing";

/** The size and colour to pre-select: M if possible, and one that is in stock. */
export function firstVariant(p: Product) {
  const sizes = p.sizes.length ? [...p.sizes].sort((a) => (a === "M" ? -1 : 0)) : [""];
  const colors = p.colors.length ? p.colors.map((c) => c.name) : [""];
  for (const size of sizes) {
    for (const color of colors) if (available(p, size, color) > 0) return { size, color };
  }
  return { size: sizes[0] ?? "", color: colors[0] ?? "" };
}
