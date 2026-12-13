import type { Product } from "@/shared/data/products";
import { MAX_PRICE } from "./limits";

type Checked = Pick<Product, "price" | "oldPrice" | "sizes" | "colors">;

const repeated = (list: string[]) =>
  list.find((v, i) => list.findIndex((w) => w.toLowerCase() === v.toLowerCase()) !== i);

/** What is wrong with a product, or "" when it can be saved. The database checks the same. */
export function productProblem({ price, oldPrice, sizes, colors }: Checked): string {
  const names = colors.map((c) => c.name);
  if (!(price > 0)) return "Please enter a price above 0.";
  if (price > MAX_PRICE || (oldPrice ?? 0) > MAX_PRICE) {
    return `A price can be at most Rs. ${MAX_PRICE.toLocaleString("en-PK")}.`;
  }
  if (oldPrice !== null && oldPrice <= price) {
    return "The old price must be higher than the price, or left empty.";
  }
  const size = repeated(sizes);
  if (size) return `Size ${size} is listed twice.`;
  const color = repeated(names);
  if (color) return `Colour ${color} is listed twice.`;
  // "|" separates size from colour in the stock counts.
  if ([...sizes, ...names].some((v) => v.includes("|"))) return 'Please do not use "|".';
  return "";
}
