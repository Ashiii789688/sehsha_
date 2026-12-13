import { useSingleMutation } from "@/shared/lib/single-flight";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/admin/components/Card";
import { queryStatusLabel, replyNotice } from "@/admin/format";
import { backend } from "@/shared/backend";
import type { CustomerQuery, QueryStatus } from "@/shared/backend/types";
import { Conversation } from "@/shared/components/Conversation";
import { FormError, outlineButton } from "@/shared/components/form";
import { ReplyForm } from "@/shared/components/ReplyForm";
import { whatsappLink } from "@/shared/lib/whatsapp";

export function QueryCard({ q }: { q: CustomerQuery }) {
  const queryClient = useQueryClient();
  // "Delete" takes the place of "Close", so a double click must not reach it.
  const setStatus = useSingleMutation(
    {
      mutationFn: (status: QueryStatus) => backend.setQueryStatus(q.id, status),
      onSettled: () => queryClient.invalidateQueries(),
    },
    800,
  );

  const remove = useSingleMutation({
    mutationFn: () => backend.removeQuery(q.id),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const startedByVisitor = q.messages[0]?.from === "customer";

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="break-words">
          <p className="font-display text-2xl">
            #{q.query_no} · {q.about || "General question"}
          </p>
          <p className="text-sm">
            {q.customer_name} ·{" "}
            <a href={`tel:${q.phone}`} className="underline">
              {q.phone}
            </a>{" "}
            ·{" "}
            <a
              href={whatsappLink(q.phone, replyNotice(q.query_no))}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Tell on WhatsApp
            </a>
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs ${q.status === "open" ? "bg-gold text-ivory" : "bg-sand"}`}
        >
          {queryStatusLabel[q.status]}
        </span>
      </div>
      {startedByVisitor && q.about && (
        <p className="mt-3 rounded-xl bg-sand/60 px-3 py-2 text-xs">
          Anyone who knows this number could have sent this. Before sharing an address or payment
          detail, check on WhatsApp that it is really them.
        </p>
      )}
      <div className="my-4">
        <Conversation messages={q.messages} me="shop" otherName={q.customer_name} />
      </div>
      <ReplyForm onSend={(text) => backend.replyAsShop(q.id, text)} />
      <FormError message={setStatus.error?.message ?? remove.error?.message ?? ""} />
      {q.status !== "closed" && (
        <button
          onClick={() => setStatus.mutate("closed")}
          disabled={setStatus.busy}
          className={`mt-3 ${outlineButton}`}
        >
          Close conversation
        </button>
      )}
      {q.status === "closed" && (
        <button
          onClick={() => {
            if (window.confirm("Delete this conversation for good?")) remove.mutate();
          }}
          disabled={remove.busy || setStatus.busy}
          className={`mt-3 ${outlineButton}`}
        >
          Delete
        </button>
      )}
    </Card>
  );
}
