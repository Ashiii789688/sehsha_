"use client";

import { useQuery } from "@tanstack/react-query";
import { ContentForm } from "@/admin/components/content/ContentForm";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryState } from "@/admin/components/QueryState";
import { api } from "@/shared/api";

export function Content() {
  const catalog = useQuery({ queryKey: ["products"], queryFn: () => api.fetchCatalog() });
  return (
    <>
      <PageTitle title="Site Content" />
      <p className="-mt-3 mb-5 text-sm text-muted-foreground">
        The words and pictures on the shop. Press Save Changes when you finish.
      </p>
      <QueryState query={catalog} empty="" />
      {catalog.data && <ContentForm content={catalog.data.content} />}
    </>
  );
}
