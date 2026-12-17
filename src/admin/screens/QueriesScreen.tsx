"use client";

import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryCard } from "@/admin/components/queries/QueryCard";
import { QueryState } from "@/admin/components/QueryState";
import { queryStatusLabel } from "@/admin/format";
import { api } from "@/shared/api";
import { queryStatuses } from "@/shared/api/types";
import { inputClass } from "@/shared/components/form";

export function Queries() {
  const queries = useQuery({
    queryKey: ["queries"],
    queryFn: () => api.listQueries(),
    refetchInterval: 10_000, // new questions appear without reloading
  });
  const status = useSearchParams().get("status") ?? "";
  const shown = queries.data?.filter((q) => !status || q.status === status);

  return (
    <>
      <PageTitle title="Customer Queries">
        <select
          value={status}
          onChange={(e) =>
            window.history.replaceState(
              null,
              "",
              e.target.value ? `/admin/queries?status=${e.target.value}` : "/admin/queries",
            )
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
