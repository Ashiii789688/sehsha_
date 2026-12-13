import { useState } from "react";
import { inputClass, outlineButton } from "@/shared/components/form";
import type { Category } from "@/shared/data/categories";
import { SlotSelect } from "./SlotSelect";

interface Props {
  category: Category;
  products: number;
  onSave: (category: Category) => void;
  onDelete: () => void;
}

export function CategoryRow({ category, products, onSave, onDelete }: Props) {
  const [name, setName] = useState(category.name);
  const [slot, setSlot] = useState(category.slot);
  const changed = name.trim() !== category.name || slot !== category.slot;

  return (
    <div className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto]">
      <input
        aria-label={`Name of ${category.name}`}
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
        className={inputClass}
      />
      <SlotSelect label={`Look position of ${category.name}`} value={slot} onChange={setSlot} />
      <div className="flex items-center gap-2">
        <span className="whitespace-nowrap text-xs text-muted-foreground">{products} items</span>
        <button
          onClick={() => onSave({ ...category, name: name.trim(), slot })}
          disabled={!changed || !name.trim()}
          className={outlineButton}
        >
          Save
        </button>
        <button
          onClick={() => window.confirm(`Delete "${category.name}"?`) && onDelete()}
          className={`${outlineButton} text-destructive`}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
