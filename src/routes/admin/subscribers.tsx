import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Card } from "@/admin/components/Card";
import { formatDate } from "@/admin/format";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryState } from "@/admin/components/QueryState";
import { FormError, outlineButton } from "@/shared/components/form";
import { backend } from "@/shared/backend";

export const Route = createFileRoute("/admin/subscribers")({ component: Subscribers });

function Subscribers() {
  const queryClient = useQueryClient();
  const subscribers = useQuery({
    queryKey: ["subscribers"],
    queryFn: () => backend.listSubscribers(),
  });
  const [copied, setCopied] = useState(false);
  const remove = useMutation({
    mutationFn: (email: string) => backend.removeSubscriber(email),
    onSettled: () => queryClient.invalidateQueries(),
  });

  const copy = async () => {
    await navigator.clipboard.writeText(subscribers.data?.map((s) => s.email).join(", ") ?? "");
    setCopied(true);
  };

  return (
    <>
      <PageTitle title="Subscribers">
        {!!subscribers.data?.length && (
          <button onClick={copy} className={outlineButton}>
            {copied ? "Copied" : "Copy all emails"}
          </button>
        )}
      </PageTitle>
      <FormError message={remove.error?.message ?? ""} />
      <QueryState query={subscribers} empty="No subscribers yet." />
      {!!subscribers.data?.length && (
        <Card>
          <ul className="divide-y divide-border">
            {subscribers.data.map((s) => (
              <li key={s.email} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate">{s.email}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(s.created_at)}</span>
                </span>
                <button
                  onClick={() => window.confirm(`Remove ${s.email}?`) && remove.mutate(s.email)}
                  className="shrink-0 text-muted-foreground underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
