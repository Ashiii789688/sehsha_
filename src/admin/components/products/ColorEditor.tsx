import { Plus, X } from "lucide-react";
import { inputClass, outlineButton } from "@/shared/components/form";
import type { Product } from "@/shared/data/products";

/** `row` is missing on a colour that has just been added. */
type Colors = (Product["colors"][number] & { row?: string; was?: string })[];

export function ColorEditor({
  colors,
  onChange,
}: {
  colors: Colors;
  onChange: (colors: Colors) => void;
}) {
  const setColor = (index: number, change: Partial<Colors[number]>) =>
    onChange(colors.map((c, i) => (i === index ? { ...c, ...change } : c)));

  return (
    <fieldset>
      <legend className="mb-1.5 text-xs uppercase tracking-widest text-muted-foreground">
        Colours
      </legend>
      <div className="space-y-2">
        {colors.map((c, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Colour swatch"
              value={c.hex}
              onChange={(e) => setColor(i, { hex: e.target.value })}
              className="h-11 w-12 shrink-0 rounded-lg border border-taupe"
            />
            <input
              aria-label="Colour name"
              placeholder="Colour name"
              value={c.name}
              onChange={(e) => setColor(i, { name: e.target.value })}
              className={inputClass}
            />
            <button
              type="button"
              aria-label="Remove colour"
              onClick={() => onChange(colors.filter((_, x) => x !== i))}
              className="p-2"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange([...colors, { name: "", hex: "#bfae9c" }])}
        className={`mt-2 flex items-center gap-1 ${outlineButton}`}
      >
        <Plus className="h-4 w-4" /> Add colour
      </button>
    </fieldset>
  );
}
