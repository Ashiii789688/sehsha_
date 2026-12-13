import { useState, type FormEvent } from "react";
import { Card } from "@/admin/components/Card";
import { inputClass, primaryButton } from "@/shared/components/form";
import { mainCategories, type Category, type LookSlot } from "@/shared/data/categories";
import { SlotSelect } from "./SlotSelect";

export function CategoryForm({
  categories,
  onAdd,
}: {
  categories: Category[];
  onAdd: (values: Omit<Category, "id">) => void;
}) {
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [slot, setSlot] = useState<LookSlot | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const sort = categories.filter((c) => (c.parentId ?? "") === parentId).length + 1;
    onAdd({ name: name.trim(), parentId: parentId || null, slot, sort });
    setName("");
  };

  return (
    <Card>
      <p className="mb-3 font-display text-2xl">Add a category</p>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <input
          aria-label="New category name"
          placeholder="Name, e.g. Clutches"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
        <select
          aria-label="Parent category"
          value={parentId}
          onChange={(e) => setParentId(e.target.value)}
          className={inputClass}
        >
          <option value="">Main category</option>
          {mainCategories(categories).map((c) => (
            <option key={c.id} value={c.id}>
              Inside {c.name}
            </option>
          ))}
        </select>
        <SlotSelect label="Build Your Look position" value={slot} onChange={setSlot} />
        <button className={primaryButton}>Add</button>
      </form>
    </Card>
  );
}
