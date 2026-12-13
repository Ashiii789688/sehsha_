import { MAX_PRICE } from "@/shared/lib/limits";
import { useSingleMutation } from "@/shared/lib/single-flight";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { backend } from "@/shared/backend";
import {
  requestStatuses,
  type CustomRequest,
  type RequestChanges,
  type RequestStatus,
} from "@/shared/backend/types";
import { formatDate } from "@/admin/format";
import {
  Field,
  FormError,
  inputClass,
  primaryButton,
  outlineButton,
} from "@/shared/components/form";
import { NumberInput } from "@/shared/components/NumberInput";
import { whatsappLink } from "@/shared/lib/whatsapp";
import { Card } from "./Card";
import { CustomerChat } from "./queries/CustomerChat";
import { RequestDetails } from "./RequestDetails";

export function RequestCard({ r }: { r: CustomRequest }) {
  const queryClient = useQueryClient();
  // Only what was changed here is kept, so saving cannot undo a change made elsewhere.
  const [draft, setDraft] = useState<{ status?: RequestStatus; price?: string; note?: string }>({});
  const status = draft.status ?? r.status;
  const price = draft.price ?? r.quoted_price?.toString() ?? "";
  const note = draft.note ?? r.admin_note;
  const save = useSingleMutation({
    mutationFn: async () => {
      if (status !== "new" && status !== "cancelled" && !Number(price)) {
        throw new Error("Please enter the price first.");
      }
      if (Number(price) > MAX_PRICE) {
        throw new Error(`A price can be at most Rs. ${MAX_PRICE.toLocaleString("en-PK")}.`);
      }
      const changes: RequestChanges = {};
      if (draft.status !== undefined) changes.status = draft.status;
      if (draft.price !== undefined) changes.quoted_price = Number(draft.price) || null;
      if (draft.note !== undefined) changes.admin_note = draft.note;
      if (Object.keys(changes).length) await backend.updateRequest(r.id, changes);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setDraft({});
    },
  });
  const remove = useSingleMutation({
    mutationFn: () => backend.removeRequest(r.id),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  const trackLink = `${window.location.origin}/track?order=${r.request_no}&type=custom`;
  const message = `Assalam o Alaikum, this is SEHSHA about your custom ${r.garment.toLowerCase()} request #${r.request_no}.${price ? ` The price is Rs. ${price}.` : ""} Check it here: ${trackLink}`;

  return (
    <Card>
      <p className="font-display text-2xl">
        #{r.request_no} · {r.garment}
      </p>
      <p className="text-xs text-muted-foreground">{formatDate(r.created_at)}</p>
      <div className="mt-3 grid gap-4 text-sm md:grid-cols-2">
        <div className="space-y-1 break-words">
          <p className="font-medium">
            {r.customer_name} · {r.city}
          </p>
          <p>
            <a href={`tel:${r.phone}`} className="underline">
              {r.phone}
            </a>
            {" · "}
            <a
              href={whatsappLink(r.phone, message)}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              WhatsApp
            </a>
          </p>
          <RequestDetails r={r} />
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Status">
              <select
                value={status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as RequestStatus })}
                className={`${inputClass} capitalize`}
              >
                {requestStatuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Price (Rs.)">
              <NumberInput value={price} onChange={(next) => setDraft({ ...draft, price: next })} />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">
            {status === "new" && price
              ? "Choose “quoted” so the customer can see this price."
              : "The customer sees the status and price on the Track page, not your note."}
          </p>
          <Field label="Private note">
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              className={inputClass}
            />
          </Field>
          <FormError message={save.error?.message ?? remove.error?.message ?? ""} />
          <button disabled={save.busy} className={primaryButton}>
            {save.busy ? "Saving…" : "Save"}
          </button>
          {save.isSuccess && <span className="ml-3 text-muted-foreground">Saved</span>}
          {r.status === "cancelled" && (
            <button
              type="button"
              disabled={remove.busy || save.busy}
              onClick={() => {
                if (window.confirm("Delete this cancelled request for good?")) remove.mutate();
              }}
              className={`ml-3 ${outlineButton}`}
            >
              Delete
            </button>
          )}
        </form>
      </div>
      <div className="mt-4 border-t border-border pt-4">
        <CustomerChat
          name={r.customer_name}
          phone={r.phone}
          about={`Custom request #${r.request_no}`}
        />
      </div>
    </Card>
  );
}
