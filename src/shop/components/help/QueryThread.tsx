import { useQuery } from "@tanstack/react-query";
import { backend } from "@/shared/backend";
import { errorText } from "@/shared/backend/errors";
import { outlineButton } from "@/shared/components/form";
import { Conversation } from "@/shared/components/Conversation";
import { ReplyForm } from "@/shared/components/ReplyForm";

const statusText = {
  open: "Waiting for our reply",
  answered: "We have replied",
  closed: "Closed. Send a message to reopen it.",
};

export function QueryThread({ queryNo, phone }: { queryNo: number; phone: string }) {
  const thread = useQuery({
    queryKey: ["my-query", queryNo, phone],
    queryFn: () => backend.trackQuery(queryNo, phone),
    refetchInterval: 10_000, // new replies appear without reloading the page
  });

  if (!thread.data) {
    if (!thread.isError) return <p className="text-center text-muted-foreground">Loading…</p>;
    return (
      <div className="text-center">
        <p className="mb-3">
          Your question is #{queryNo}. We could not load it: {errorText(thread.error)}
        </p>
        <button onClick={() => thread.refetch()} className={outlineButton}>
          Try again
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-4 rounded-2xl bg-card p-4 shadow-soft md:p-5">
      <div>
        <p className="font-display text-2xl">Question #{thread.data.query_no}</p>
        <p className="text-xs text-muted-foreground">
          {[thread.data.about, statusText[thread.data.status]].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Keep this number. With your phone number, it opens this conversation again.
        </p>
      </div>
      <Conversation messages={thread.data.messages} me="customer" otherName="SEHSHA" />
      <ReplyForm onSend={(text) => backend.replyToQuery(queryNo, phone, text)} />
    </div>
  );
}
