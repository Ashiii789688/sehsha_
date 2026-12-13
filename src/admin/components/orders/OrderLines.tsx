import { X } from "lucide-react";
import { inputClass } from "@/shared/components/form";
import { NumberInput } from "@/shared/components/NumberInput";
import type { Order } from "@/shared/backend/types";
import { formatPrice, type Product } from "@/shared/data/products";
import { orderLines } from "@/shared/lib/order-edit";
import { variantKey } from "@/shared/lib/pricing";
import { firstVariant } from "@/shared/lib/variant";
import { toEditLines, type DraftLine } from "./draft-lines";

interface Props {
  lines: DraftLine[];
  onChange: (lines: DraftLine[]) => void;
  /** The order's items as they are now; none for a new order. */
  before: Order["order_items"];
  products: Product[];
}

const small = "space-y-1 text-xs text-muted-foreground";

function Choice({
  label,
  of,
  value,
  options,
  onChange,
}: {
  label: string;
  /** The item's name, so that each box can be told apart. */
  of: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  if (!options.length && !value) return null;
  return (
    <label className={small}>
      {label}
      <select
        aria-label={`${label} of ${of}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      >
        {!options.includes(value) && <option value={value}>{value} (no longer made)</option>}
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

export function OrderLines({ lines, onChange, before, products }: Props) {
  const rows = orderLines(toEditLines(lines), before, products);
  const update = (key: string, change: Partial<DraftLine>) =>
    onChange(lines.map((l) => (l.key === key ? { ...l, ...change } : l)));

  const add = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    onChange([
      ...lines,
      {
        key: `new-${Date.now()}-${lines.length}`,
        productId,
        ...firstVariant(product),
        quantity: "1",
      },
    ]);
  };

  return (
    <div className="space-y-3">
      {lines.map((line, i) => {
        const { product, name, price } = rows[i]!;
        // What this order already holds counts as available to it.
        const held = before
          .filter((b) => b.product_id === product?.id)
          .filter((b) => b.size === line.size && b.color === line.color)
          .reduce((sum, b) => sum + b.quantity, 0);
        const left = product?.stock
          ? (product.stock[variantKey(line.size, line.color)] ?? 0) + held
          : null;
        return (
          <div key={line.key} role="group" aria-label={name} className="rounded-xl bg-sand/40 p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 break-words text-sm font-medium">
                {name}
                <span className="block text-xs font-normal text-muted-foreground">
                  {formatPrice(price)} each{left !== null && ` · ${left} available`}
                </span>
              </p>
              <button
                type="button"
                aria-label={`Remove ${name}`}
                onClick={() => onChange(lines.filter((l) => l.key !== line.key))}
                className="p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Choice
                label="Size"
                of={name}
                value={line.size}
                options={product?.sizes ?? []}
                onChange={(size) => update(line.key, { size })}
              />
              <Choice
                label="Colour"
                of={name}
                value={line.color}
                options={product?.colors.map((c) => c.name) ?? []}
                onChange={(color) => update(line.key, { color })}
              />
              <label className={small}>
                Quantity
                <NumberInput
                  aria-label={`Quantity of ${name}`}
                  value={line.quantity}
                  onChange={(quantity) => update(line.key, { quantity })}
                />
              </label>
            </div>
          </div>
        );
      })}
      <select
        aria-label="Add an item"
        value=""
        onChange={(e) => add(e.target.value)}
        className={inputClass}
      >
        <option value="">+ Add an item…</option>
        {products
          .filter((p) => p.inStock)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — {formatPrice(p.price)}
            </option>
          ))}
      </select>
    </div>
  );
}
