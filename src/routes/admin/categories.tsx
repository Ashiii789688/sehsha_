import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CategoryForm } from "@/admin/components/categories/CategoryForm";
import { CategoryRow } from "@/admin/components/categories/CategoryRow";
import { Card } from "@/admin/components/Card";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryState } from "@/admin/components/QueryState";
import { backend } from "@/shared/backend";
import { FormError } from "@/shared/components/form";
import { mainCategories, subCategories, type Category } from "@/shared/data/categories";

export const Route = createFileRoute("/admin/categories")({ component: Categories });

function Categories() {
  const queryClient = useQueryClient();
  const catalog = useQuery({ queryKey: ["products"], queryFn: () => backend.fetchCatalog() });
  const onSettled = () => queryClient.invalidateQueries();
  const save = useMutation({
    mutationFn: ({ id, values }: { id: string | null; values: Omit<Category, "id"> }) =>
      backend.saveCategory(id, values),
    onSettled,
  });
  const remove = useMutation({
    mutationFn: (id: string) => backend.removeCategory(id),
    onSettled,
  });
  const all = catalog.data?.categories ?? [];

  const row = (c: Category) => (
    <CategoryRow
      key={`${c.id}-${c.name}-${c.slot}`}
      category={c}
      products={catalog.data?.products.filter((p) => p.category === c.id).length ?? 0}
      onSave={({ id, ...values }) => save.mutate({ id, values })}
      onDelete={() => remove.mutate(c.id)}
    />
  );

  return (
    <>
      <PageTitle title="Categories" />
      <CategoryForm categories={all} onAdd={(values) => save.mutate({ id: null, values })} />
      <FormError message={(save.error ?? remove.error)?.message ?? ""} />
      <QueryState query={catalog} empty="" />
      <div className="mt-4 space-y-3">
        {mainCategories(all).map((main) => (
          <Card key={main.id}>
            {row(main)}
            {subCategories(all, main.id).length > 0 && (
              <div className="ml-3 mt-3 space-y-3 border-l-2 border-sand pl-3">
                {subCategories(all, main.id).map(row)}
              </div>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
