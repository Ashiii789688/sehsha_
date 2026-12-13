import { inputClass } from "@/shared/components/form";
import { NumberInput } from "@/shared/components/NumberInput";
import { variantKey } from "@/shared/lib/pricing";

type Stock = Record<string, number> | null;

interface Props {
  sizes: string[];
  /** `key` is what the stock is counted under, `label` what the admin reads. */
  colors: { key: string; label: string }[];
  stock: Stock;
  onChange: (stock: Stock) => void;
}

/** One quantity box for every size and colour. */
export function StockEditor({ sizes, colors, stock, onChange }: Props) {
  const variants = (sizes.length ? sizes : [""]).flatMap((size) =>
    (colors.length ? colors : [{ key: "", label: "" }]).map((color) => ({
      key: variantKey(size, color.key),
      label: [size, color.label].filter(Boolean).join(" · ") || "Pieces",
    })),
  );

  return (
    <fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={stock !== null}
          onChange={(e) => onChange(e.target.checked ? {} : null)}
          className="h-4 w-4"
        />
        Count stock for this product
      </label>
      {stock && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {variants.map((v) => (
            <label key={v.key} className="text-xs text-muted-foreground">
              {v.label}
              <NumberInput
                value={String(stock[v.key] ?? 0)}
                onChange={(value) => onChange({ ...stock, [v.key]: Number(value) })}
                onFocus={(e) => e.target.select()}
                className={`mt-1 ${inputClass}`}
              />
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
