import type { Category } from "@/shared/data/categories";
import type { SiteContent } from "@/shared/data/content";
import { MAX_DELIVERY } from "@/shared/lib/limits";
import type { Settings } from "@/shared/lib/pricing";
import { changeOne, db } from "./db";
import { dbCode, fail } from "./errors";

// Categories, delivery and discount, and the words and pictures of the shop.

/** `id` null adds a new category. */
export async function saveCategory(id: string | null, values: Omit<Category, "id">) {
  const name = values.name.trim();
  if (!name || name.length > 60) fail("Please enter a category name of up to 60 letters.");
  const row = [name, values.parentId, values.slot, values.sort];
  try {
    if (id) {
      await changeOne(
        "update public.categories set name = $1, parent_id = $2, slot = $3, sort = $4 where id = $5",
        [...row, id],
        "That category no longer exists.",
      );
    } else {
      await db().query(
        "insert into public.categories (name, parent_id, slot, sort) values ($1, $2, $3, $4)",
        row,
      );
    }
  } catch (error) {
    // 23505 = the name is taken
    if (dbCode(error) === "23505") fail("A category with that name already exists.");
    throw error;
  }
}

export async function removeCategory(id: string) {
  try {
    await changeOne(
      "delete from public.categories where id = $1",
      [id],
      "That category has already been deleted.",
    );
  } catch (error) {
    // 23503 = something still points at it
    if (dbCode(error) === "23503") fail("Move or delete its products and subcategories first.");
    throw error;
  }
}

export async function saveSettings({ deliveryCharge, lookDiscount }: Settings) {
  if (deliveryCharge < 0 || deliveryCharge > MAX_DELIVERY) {
    fail("That delivery charge is too high.");
  }
  if (lookDiscount < 0 || lookDiscount > 90) fail("The discount must be between 0 and 90.");
  await db().query(
    "update public.settings set delivery_charge = $1, look_discount = $2 where id = 1",
    [deliveryCharge, lookDiscount],
  );
}

/** Saves only the sections that were changed, so two people editing do not undo each other. */
export async function saveContent(changes: Partial<SiteContent>) {
  await db().query("update public.settings set content = content || $1::text::jsonb where id = 1", [
    JSON.stringify(changes),
  ]);
}
