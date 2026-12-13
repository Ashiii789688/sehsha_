import { useSingleMutation } from "@/shared/lib/single-flight";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Card } from "@/admin/components/Card";
import { CustomerChat } from "@/admin/components/queries/CustomerChat";
import { formatDate } from "@/admin/format";
import { backend } from "@/shared/backend";
import {
  editableStatuses,
  nextStatuses,
  paymentStatuses,
  type Catalog,
  type Order,
  type OrderChanges,
  type OrderStatus,
  type PaymentStatus,
} from "@/shared/backend/types";
import {
  Field,
  FormError,
  inputClass,
  outlineButton,
  primaryButton,
} from "@/shared/components/form";
import { SafeImage } from "@/shared/components/SafeImage";
import { Timeline } from "@/shared/components/Timeline";
import { formatPrice } from "@/shared/data/products";
import { whatsappLink } from "@/shared/lib/whatsapp";
import { Invoice } from "./Invoice";
import { OrderForm } from "./OrderForm";
import { StatusBadge } from "./StatusBadge";

interface Props {
  order: Order;
  /** Missing until the catalogue has loaded. */
  shop: Catalog | undefined;
  /** Other orders placed with the same phone number. */
  earlier: Order[];
  onBack: () => void;
  onOpen: (id: string) => void;
}

const actionLabel: Record<OrderStatus, string> = {
  pending: "Mark pending",
  confirmed: "Confirm order",
  shipped: "Mark shipped",
  delivered: "Mark delivered",
  cancelled: "Cancel order",
  returned: "Mark returned",
};

export function OrderDetails({ order: o, shop, earlier, onBack, onOpen }: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const products = shop?.products ?? [];
  const onSettled = () => queryClient.invalidateQueries();
  // Only what was typed here is kept, so saving cannot undo a change made elsewhere.
  const [draft, setDraft] = useState<OrderChanges>({});
  const form = {
    payment_status: o.payment_status,
    courier: o.courier,
    tracking: o.tracking,
    admin_note: o.admin_note,
    ...draft,
  };
  // The next step's button appears where this one was, so a double click must not reach it.
  const move = useSingleMutation(
    { mutationFn: (status: OrderStatus) => backend.setOrderStatus(o.id, status), onSettled },
    800,
  );
  const save = useSingleMutation({
    mutationFn: async () => {
      if (Object.keys(draft).length) await backend.updateOrder(o.id, draft);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setDraft({});
    },
  });
  const remove = useSingleMutation({
    mutationFn: () => backend.removeOrder(o.id),
    onSuccess: () => {
      onBack();
      return queryClient.invalidateQueries();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const spent = earlier.filter((e) => e.status === "delivered").reduce((s, e) => s + e.total, 0);
  const returned = earlier.filter((e) => e.status === "returned").length;

  if (editing && shop) {
    const close = () => setEditing(false);
    return <OrderForm order={o} shop={shop} onDone={close} onCancel={close} />;
  }

  return (
    <div className="space-y-4">
      <button onClick={onBack} className={outlineButton}>
        ← All orders
      </button>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl">Order #{o.order_no}</h1>
            <p className="text-xs text-muted-foreground">{formatDate(o.created_at)}</p>
          </div>
          <StatusBadge status={o.status} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {nextStatuses[o.status].map((status) => (
            <button
              key={status}
              disabled={move.busy}
              onClick={() => {
                if (
                  (status === "cancelled" || status === "returned") &&
                  !window.confirm(`${actionLabel[status]}?`)
                )
                  return;
                move.mutate(status);
              }}
              className={
                status === "cancelled" || status === "returned" ? outlineButton : primaryButton
              }
            >
              {actionLabel[status]}
            </button>
          ))}
          {editableStatuses.includes(o.status) && (
            <button onClick={() => setEditing(true)} disabled={!shop} className={outlineButton}>
              Edit order
            </button>
          )}
          <button onClick={() => window.print()} className={outlineButton}>
            Print invoice
          </button>
          {o.status === "cancelled" && (
            <button
              disabled={remove.busy || move.busy}
              onClick={() => {
                if (window.confirm("Delete this cancelled order for good?")) remove.mutate();
              }}
              className={outlineButton}
            >
              Delete order
            </button>
          )}
        </div>
        <FormError message={move.error?.message ?? remove.error?.message ?? ""} />
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-display text-2xl">Items</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {o.order_items.map((i) => (
              <li key={i.id} className="flex items-center gap-3">
                <SafeImage
                  src={products.find((p) => p.id === i.product_id)?.image ?? ""}
                  label="—"
                  alt=""
                  className="aspect-[3/4] w-12 shrink-0 rounded-lg"
                />
                <span className="min-w-0 flex-1">
                  {i.quantity} × {i.name}
                  <span className="block text-xs text-muted-foreground">
                    {[i.size, i.color].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="shrink-0">{formatPrice(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
            {[
              ["Subtotal", o.subtotal],
              ["Discount", -o.discount],
              ["Delivery", o.delivery],
            ].map(([label, amount]) => (
              <div key={label} className="flex justify-between">
                <dt>{label}</dt>
                <dd>
                  {Number(amount) < 0 ? "− " : ""}
                  {formatPrice(Math.abs(Number(amount)))}
                </dd>
              </div>
            ))}
            <div className="flex justify-between text-base font-medium">
              <dt>Total</dt>
              <dd>{formatPrice(o.total)}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <h2 className="font-display text-2xl">Customer</h2>
          <div className="mt-3 break-words text-sm">
            <p className="font-medium">{o.customer_name}</p>
            <p>
              <a href={`tel:${o.phone}`} className="underline">
                {o.phone}
              </a>
              {" · "}
              <a
                href={whatsappLink(
                  o.phone,
                  `Assalam o Alaikum, this is SEHSHA about your order #${o.order_no}.`,
                )}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                WhatsApp
              </a>
            </p>
            <p>
              {o.address}, {o.city}
            </p>
            {o.notes && <p className="mt-1 text-muted-foreground">Customer note: {o.notes}</p>}
          </div>
          <div className="mt-4 rounded-xl bg-sand/60 p-3 text-sm">
            {earlier.length === 0 ? (
              "First order from this number."
            ) : (
              <>
                <p>
                  {earlier.length} other order{earlier.length > 1 ? "s" : ""} · {formatPrice(spent)}{" "}
                  delivered
                  {returned > 0 && <span className="text-destructive"> · {returned} returned</span>}
                </p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {earlier.map((e) => (
                    <button key={e.id} onClick={() => onOpen(e.id)} className="underline">
                      #{e.order_no}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="mt-4">
            <CustomerChat name={o.customer_name} phone={o.phone} about={`Order #${o.order_no}`} />
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-2xl">Payment and delivery</h2>
          <form onSubmit={submit} className="mt-3 space-y-3">
            <Field label="Payment">
              <select
                value={form.payment_status}
                onChange={(e) =>
                  setDraft({ ...draft, payment_status: e.target.value as PaymentStatus })
                }
                className={`${inputClass} capitalize`}
              >
                {paymentStatuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Courier">
                <input
                  value={form.courier}
                  onChange={(e) => setDraft({ ...draft, courier: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Tracking number">
                <input
                  value={form.tracking}
                  onChange={(e) => setDraft({ ...draft, tracking: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="Private note">
              <textarea
                rows={2}
                value={form.admin_note}
                onChange={(e) => setDraft({ ...draft, admin_note: e.target.value })}
                className={inputClass}
              />
            </Field>
            <FormError message={save.error?.message ?? ""} />
            <button disabled={save.busy} className={primaryButton}>
              Save
            </button>
            {save.isSuccess && <span className="ml-3 text-sm text-muted-foreground">Saved</span>}
          </form>
        </Card>

        <Card>
          <h2 className="mb-3 font-display text-2xl">History</h2>
          <Timeline history={o.history} />
        </Card>
      </div>

      <Invoice order={o} />
    </div>
  );
}
