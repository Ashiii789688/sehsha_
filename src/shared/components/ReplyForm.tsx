import { useSingleMutation } from "@/shared/lib/single-flight";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { errorText } from "@/shared/backend/errors";
import { FormError, inputClass, primaryButton } from "./form";

/** A message box. After sending, everything on screen reloads so the reply appears. */
export function ReplyForm({ onSend }: { onSend: (text: string) => Promise<unknown> }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const send = useSingleMutation({
    mutationFn: () => onSend(text.trim()),
    onSuccess: () => {
      setText("");
      return queryClient.invalidateQueries();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) send.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        maxLength={1000}
        placeholder="Write a message…"
        aria-label="Message"
        className={inputClass}
      />
      <FormError message={send.error ? errorText(send.error) : ""} />
      <button disabled={send.busy || !text.trim()} className={primaryButton}>
        {send.busy ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
