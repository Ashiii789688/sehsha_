"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryState } from "@/admin/components/QueryState";
import { RequestCard } from "@/admin/components/RequestCard";

export function Requests() {
  const requests = useQuery({
    queryKey: ["requests"],
    queryFn: () => api.listRequests(),
    refetchInterval: 30_000,
  });
  return (
    <>
      <PageTitle title="Custom Requests" />
      <QueryState query={requests} empty="No custom requests yet." />
      <div className="space-y-3">
        {requests.data?.map((r) => (
          <RequestCard key={r.id} r={r} />
        ))}
      </div>
    </>
  );
}
