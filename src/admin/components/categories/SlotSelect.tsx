import { inputClass } from "@/shared/components/form";
import { lookSlots, type LookSlot } from "@/shared/data/categories";

export function SlotSelect({
  value,
  onChange,
  label,
}: {
  value: LookSlot | null;
  onChange: (slot: LookSlot | null) => void;
  label: string;
}) {
  return (
    <select
      aria-label={label}
      value={value ?? ""}
      onChange={(e) => onChange((e.target.value || null) as LookSlot | null)}
      className={inputClass}
    >
      <option value="">Look: same as parent / none</option>
      {lookSlots.map((s) => (
        <option key={s.id} value={s.id}>
          Look: {s.label}
        </option>
      ))}
    </select>
  );
}
