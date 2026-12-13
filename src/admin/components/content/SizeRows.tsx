import { inputClass, outlineButton } from "@/shared/components/form";
import { NumberInput } from "@/shared/components/NumberInput";
import type { SiteContent } from "@/shared/data/content";

type Rows = SiteContent["sizes"];

export function SizeRows({ rows, onChange }: { rows: Rows; onChange: (rows: Rows) => void }) {
  const change = (index: number, changes: Partial<Rows[number]>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 text-xs uppercase text-muted-foreground">
        <span>Size</span>
        <span>Bust</span>
        <span>Waist</span>
        <span className="w-9" />
      </div>
      {rows.map((row, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
          <input
            value={row.size}
            onChange={(e) => change(i, { size: e.target.value })}
            aria-label={`Size ${i + 1}`}
            className={inputClass}
          />
          <NumberInput
            decimal
            value={row.bust}
            onChange={(bust) => change(i, { bust })}
            aria-label={`Bust ${i + 1}`}
          />
          <NumberInput
            decimal
            value={row.waist}
            onChange={(waist) => change(i, { waist })}
            aria-label={`Waist ${i + 1}`}
          />
          <button
            type="button"
            onClick={() => onChange(rows.filter((_, x) => x !== i))}
            aria-label={`Remove size ${i + 1}`}
            className="w-9 rounded-full text-xl hover:bg-sand"
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...rows, { size: "", bust: "", waist: "" }])}
        className={outlineButton}
      >
        + Add a size
      </button>
    </div>
  );
}
