import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ContentForm } from "@/admin/components/content/ContentForm";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryState } from "@/admin/components/QueryState";
import { backend } from "@/shared/backend";

export const Route = createFileRoute("/admin/content")({ component: Content });

function Content() {
  const catalog = useQuery({ queryKey: ["products"], queryFn: () => backend.fetchCatalog() });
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
