import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryCard } from "@/admin/components/queries/QueryCard";
import { QueryState } from "@/admin/components/QueryState";
import { queryStatusLabel } from "@/admin/format";
import { backend } from "@/shared/backend";
import { queryStatuses } from "@/shared/backend/types";
import { inputClass } from "@/shared/components/form";

export const Route = createFileRoute("/admin/queries")({
  validateSearch: (search: Record<string, unknown>): { status?: string } =>
    typeof search["status"] === "string" ? { status: search["status"] } : {},
  component: Queries,
});

function Queries() {
  const queries = useQuery({
    queryKey: ["queries"],
    queryFn: () => backend.listQueries(),
    refetchInterval: 10_000, // new questions appear without reloading
  });
  const { status = "" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const shown = queries.data?.filter((q) => !status || q.status === status);

  return (
    <>
      <PageTitle title="Customer Queries">
        <select
          value={status}
          onChange={(e) =>
            navigate({ search: e.target.value ? { status: e.target.value } : {}, replace: true })
          }
          aria-label="Filter by status"
          className={`${inputClass} w-auto`}
        >
          <option value="">All conversations</option>
          {queryStatuses.map((s) => (
            <option key={s} value={s}>
              {queryStatusLabel[s]}
            </option>
          ))}
        </select>
      </PageTitle>
      <QueryState query={queries} empty="No questions yet." />
      {!!queries.data?.length && !shown?.length && (
        <p className="text-muted-foreground">Nothing here.</p>
      )}
      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        {shown?.map((q) => (
          <QueryCard key={q.id} q={q} />
        ))}
      </div>
    </>
  );
}
