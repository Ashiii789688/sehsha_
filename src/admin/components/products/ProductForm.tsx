import { useSingleMutation } from "@/shared/lib/single-flight";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PageTitle } from "@/admin/components/PageTitle";
import {
  Field,
  FormError,
  inputClass,
  outlineButton,
  primaryButton,
} from "@/shared/components/form";
import { NumberInput } from "@/shared/components/NumberInput";
import { mainCategories, subCategories, type Category } from "@/shared/data/categories";
import type { Product } from "@/shared/data/products";
import { compressImage } from "@/shared/lib/image";
import { productProblem } from "@/shared/lib/product-rules";
import { pruneStock, renameStock } from "@/shared/lib/stock";
import { backend } from "@/shared/backend";
import { ColorEditor } from "./ColorEditor";
import { StockEditor } from "./StockEditor";

type FormColor = Product["colors"][number] & { row: string; was?: string };

export function ProductForm({
  product,
  categories,
  onDone,
}: {
  product: Product | null;
  categories: Category[];
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: product?.name ?? "",
    category: product?.category ?? mainCategories(categories)[0]?.id ?? "",
    price: product?.price.toString() ?? "",
    oldPrice: product?.oldPrice?.toString() ?? "",
    badge: product?.badge ?? "",
    fabric: product?.fabric ?? "",
    sizes: (product?.sizes ?? ["XS", "S", "M", "L", "XL"]).join(", "),
    description: product?.description ?? "",
  });
  // Stock is counted by each colour's row while editing, so renaming cannot mix two up.
  // A saved colour's row is its name; a new one gets a number.
  const [colors, setColors] = useState<FormColor[]>(() =>
    product
      ? product.colors.map((c) => ({ ...c, row: c.name, was: c.name }))
      : [{ name: "Black", hex: "#1f1b19", row: "new-0" }],
  );
  const nextRow = useRef(1);
  const [inStock, setInStock] = useState(product?.inStock ?? true);
  const [stock, setStock] = useState(product?.stock ?? null);
  const [openedStock] = useState(product?.stock ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(product?.image ?? "");

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const sizes = form.sizes
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const named = colors.filter((c) => c.name.trim());

  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
    className: inputClass,
  });

  const save = useSingleMutation({
    mutationFn: async () => {
      const price = Math.round(Number(form.price));
      if (!form.name.trim()) throw new Error("Please enter a name.");

      const values = {
        price,
        oldPrice: Number(form.oldPrice) || null,
        sizes,
        colors: named.map(({ name, hex }) => ({ name: name.trim(), hex })),
      };
      const problem = productProblem(values);
      if (problem) throw new Error(problem);
      if (!file && !product) throw new Error("Please choose a photo.");
      // From row keys back to colour names.
      const counted = renameStock(
        pruneStock(
          stock,
          sizes,
          named.map((c) => c.row),
        ),
        named.map((c) => ({ from: c.row, to: c.name.trim() })),
      );
      const renames = named.flatMap((c) =>
        c.was && c.was !== c.name.trim() ? [{ from: c.was, to: c.name.trim() }] : [],
      );

      await backend.saveProduct(
        product?.id ?? null,
        {
          name: form.name.trim(),
          category: form.category,
          ...values,
          badge: (form.badge || null) as Product["badge"],
          fabric: form.fabric.trim() || null,
          stock: counted,
          description: form.description.trim(),
          image: product?.image ?? "",
          inStock,
        },
        file ? await compressImage(file) : null,
        openedStock,
        renames,
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onDone();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <>
      <PageTitle title={product ? "Edit Product" : "Add Product"} />
      <form onSubmit={submit} noValidate className="max-w-2xl space-y-4">
        <Field label="Photo">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className={inputClass}
          />
        </Field>
        {preview && <img src={preview} alt="Preview" className="h-40 rounded-xl object-cover" />}
        <Field label="Name">
          <input {...bind("name")} maxLength={120} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            <select {...bind("category")}>
              {mainCategories(categories).flatMap((main) => [
                <option key={main.id} value={main.id}>
                  {main.name}
                </option>,
                ...subCategories(categories, main.id).map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {"   — " + sub.name}
                  </option>
                )),
              ])}
            </select>
          </Field>
          <Field label="Badge">
            <select {...bind("badge")}>
              <option value="">None</option>
              <option>New</option>
              <option>Sale</option>
            </select>
          </Field>
          <Field label="Price (Rs.)">
            <NumberInput value={form.price} onChange={(price) => setForm({ ...form, price })} />
          </Field>
          <Field label="Old price (optional)">
            <NumberInput
              value={form.oldPrice}
              onChange={(oldPrice) => setForm({ ...form, oldPrice })}
            />
          </Field>
          <Field label="Fabric (optional)">
            <input {...bind("fabric")} />
          </Field>
          <Field label="Sizes, comma separated">
            <input {...bind("sizes")} placeholder="Leave empty for accessories" />
          </Field>
        </div>
        <ColorEditor
          colors={colors}
          onChange={(next) =>
            setColors(next.map((c) => ({ ...c, row: c.row ?? `new-${nextRow.current++}` })))
          }
        />
        <StockEditor
          sizes={sizes}
          colors={named.map((c) => ({ key: c.row, label: c.name.trim() }))}
          stock={stock}
          onChange={setStock}
        />
        <Field label="Description">
          <textarea {...bind("description")} rows={3} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => setInStock(e.target.checked)}
            className="h-4 w-4"
          />
          Available for sale
        </label>
        <FormError message={save.error?.message ?? ""} />
        <div className="flex gap-3">
          <button disabled={save.busy} className={primaryButton}>
            {save.busy ? "Saving…" : "Save Product"}
          </button>
          <button type="button" onClick={onDone} className={outlineButton}>
            Cancel
          </button>
        </div>
      </form>
    </>
  );
}
