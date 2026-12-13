/** Where a category's products go in "Build Your Look". */
export const lookSlots = [
  { id: "outfit", label: "Outfit" },
  { id: "top", label: "Top" },
  { id: "bottom", label: "Bottom" },
  { id: "bag", label: "Bag" },
  { id: "jewellery", label: "Jewellery" },
  { id: "extra", label: "Finishing touch" },
] as const;

export type LookSlot = (typeof lookSlots)[number]["id"];

export interface Category {
  id: string;
  name: string;
  /** null for a main category. Subcategories are one level deep. */
  parentId: string | null;
  slot: LookSlot | null;
  sort: number;
}

const category = (
  id: string,
  name: string,
  sort: number,
  slot: LookSlot | null,
  parentId: string | null = null,
): Category => ({ id, name, sort, slot, parentId });

/** Starting categories. Mirrors supabase/schema.sql; the admin can add more. */
export const seedCategories: Category[] = [
  category("abayas", "Abayas", 1, "outfit"),
  category("dresses", "Dresses", 2, "outfit"),
  category("co-ord-sets", "Co-ord Sets", 3, "outfit"),
  category("tops", "Tops", 4, "top"),
  category("bottoms", "Bottoms", 5, "bottom"),
  category("accessories", "Accessories", 6, "extra"),
  category("handbags", "Handbags", 1, "bag", "accessories"),
  category("jewellery", "Jewellery", 2, "jewellery", "accessories"),
  category("hijab-accessories", "Hijab Accessories", 3, "extra", "accessories"),
];

const bySort = (a: Category, b: Category) => a.sort - b.sort || a.name.localeCompare(b.name);

export const mainCategories = (all: Category[]) => all.filter((c) => !c.parentId).sort(bySort);

export const subCategories = (all: Category[], parentId: string) =>
  all.filter((c) => c.parentId === parentId).sort(bySort);

export const categoryName = (all: Category[], id: string) =>
  all.find((c) => c.id === id)?.name ?? "Other";

/** True when the product's category is `id` or one of its subcategories. */
export const inCategory = (all: Category[], productCategory: string, id: string) =>
  productCategory === id || all.find((c) => c.id === productCategory)?.parentId === id;

/** A subcategory without its own slot uses its parent's. */
export function slotOf(all: Category[], id: string): LookSlot | null {
  const found = all.find((c) => c.id === id);
  if (!found) return null;
  return found.slot ?? all.find((c) => c.id === found.parentId)?.slot ?? null;
}
