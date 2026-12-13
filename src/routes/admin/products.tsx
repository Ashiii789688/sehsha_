import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { backend } from "@/shared/backend";
import { PageTitle } from "@/admin/components/PageTitle";
import { ProductForm } from "@/admin/components/products/ProductForm";
import { ProductListItem } from "@/admin/components/products/ProductListItem";
import { QueryState } from "@/admin/components/QueryState";
import { categoryName } from "@/shared/data/categories";
import { FormError, inputClass, primaryButton } from "@/shared/components/form";
import type { Product } from "@/shared/data/products";

export const Route = createFileRoute("/admin/products")({ component: Products });

function Products() {
  const queryClient = useQueryClient();
  const products = useQuery({ queryKey: ["products"], queryFn: () => backend.fetchCatalog() });
  const [search, setSearch] = useState("");
  // null = list view, "new" = adding
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => backend.removeProduct(id),
    onSettled: () => queryClient.invalidateQueries(),
  });

  const categories = products.data?.categories ?? [];
  const q = search.trim().toLowerCase();
  const list = (products.data?.products ?? []).filter((p) =>
    `${p.name} ${categoryName(categories, p.category)}`.toLowerCase().includes(q),
  );

  if (editing)
    return (
      <ProductForm
        product={editing === "new" ? null : editing}
        categories={categories}
        onDone={() => setEditing(null)}
      />
    );

  return (
    <>
      <PageTitle title="Products">
        {/* The form picks a category as it opens, so the categories must be there first. */}
        <button
          onClick={() => setEditing("new")}
          disabled={!products.data}
          className={primaryButton}
        >
          Add Product
        </button>
      </PageTitle>
      <FormError message={remove.error?.message ?? ""} />
      <QueryState query={products} empty="No products yet." />
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name or category"
        aria-label="Search products"
        className={`mb-4 max-w-sm ${inputClass}`}
      />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.map((p) => (
          <ProductListItem
            key={p.id}
            product={p}
            categoryLabel={categoryName(categories, p.category)}
            onEdit={() => setEditing(p)}
            onDelete={() => remove.mutate(p.id)}
          />
        ))}
      </div>
    </>
  );
}
