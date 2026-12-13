import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Card } from "@/admin/components/Card";
import { PageTitle } from "@/admin/components/PageTitle";
import { backend } from "@/shared/backend";
import { errorText, userError } from "@/shared/backend/errors";
import type { Catalog, Order } from "@/shared/backend/types";
import {
  Field,
  FormError,
  inputClass,
  outlineButton,
  primaryButton,
} from "@/shared/components/form";
import { NumberInput } from "@/shared/components/NumberInput";
import { formatPrice } from "@/shared/data/products";
import { orderTotals } from "@/shared/lib/order-edit";
import { useSingleMutation } from "@/shared/lib/single-flight";
import { toEditLines, type DraftLine } from "./draft-lines";
import { OrderLines } from "./OrderLines";

interface Props {
  /** Null to write down a new order. */
  order: Order | null;
  shop: Catalog;
  onDone: (orderNo: number) => void;
  onCancel: () => void;
}

/** For an order taken on WhatsApp or by phone, and for changing one that has not been sent. */
export function OrderForm({ order, shop, onDone, onCancel }: Props) {
  const queryClient = useQueryClient();
  // The order as it was when the form opened: saving fails if it has changed since.
  const [opened] = useState(order);
  const [ref] = useState(() => `shop-${Date.now().toString(36)}-${Math.random()}`);
  const [customer, setCustomer] = useState({
    name: opened?.customer_name ?? "",
    phone: opened?.phone ?? "",
    city: opened?.city ?? "",
    address: opened?.address ?? "",
    notes: opened?.notes ?? "",
  });
  const [lines, setLines] = useState<DraftLine[]>(() =>
    (opened?.order_items ?? []).map((i) => ({
      key: `item-${i.id}`,
      itemId: i.id,
      productId: i.product_id ?? "",
      size: i.size,
      color: i.color,
      quantity: String(i.quantity),
    })),
  );
  const [delivery, setDelivery] = useState(
    String(opened?.delivery ?? shop.settings.deliveryCharge),
  );
  const items = toEditLines(lines);
  const totals = orderTotals(items, opened, shop, Number(delivery));
  const changed = opened && totals.total !== opened.total;

  const save = useSingleMutation({
    mutationFn: async () => {
      // An empty box must not quietly become free delivery.
      if (!delivery) throw userError("Please enter the delivery charge (0 for free).");
      return backend.saveOrder(opened ? { id: opened.id, revision: opened.revision ?? 0 } : null, {
        customer,
        items,
        delivery: Number(delivery),
        ...(opened ? {} : { ref }),
      });
    },
    onSuccess: async (orderNo) => {
      await queryClient.invalidateQueries();
      onDone(orderNo);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  const bind = (key: keyof typeof customer) => ({
    value: customer[key],
    onChange: (e: { target: { value: string } }) =>
      setCustomer({ ...customer, [key]: e.target.value }),
    className: inputClass,
  });

  return (
    <>
      <PageTitle title={opened ? `Edit Order #${opened.order_no}` : "New Order"} />
      <form onSubmit={submit} noValidate className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-display text-2xl">Customer</h2>
          <div className="space-y-3">
            <Field label="Customer name">
              <input {...bind("name")} maxLength={80} />
            </Field>
            <Field label="Phone">
              <input {...bind("phone")} type="tel" placeholder="03XX XXXXXXX" />
            </Field>
            <Field label="City">
              <input {...bind("city")} maxLength={60} />
            </Field>
            <Field label="Address">
              <textarea {...bind("address")} rows={2} maxLength={300} />
            </Field>
            <Field label="Customer note">
              <textarea {...bind("notes")} rows={2} maxLength={500} />
            </Field>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-display text-2xl">Items</h2>
          <OrderLines
            lines={lines}
            onChange={setLines}
            before={opened?.order_items ?? []}
            products={shop.products}
          />
          <Field label="Delivery charge (Rs.)" className="mt-4">
            <NumberInput value={delivery} onChange={setDelivery} />
          </Field>
          <dl className="mt-4 space-y-1 border-t border-border pt-3 text-sm">
            <Row label="Subtotal" value={formatPrice(totals.subtotal)} />
            <Row label="Discount" value={`− ${formatPrice(totals.discount)}`} />
            <Row label="Delivery" value={formatPrice(totals.delivery)} />
            <div className="flex justify-between text-base font-medium">
              <dt>Total</dt>
              <dd>{formatPrice(totals.total)}</dd>
            </div>
          </dl>
          {changed && (
            <p className="mt-2 text-sm text-muted-foreground">
              Was {formatPrice(opened.total)}. Tell the customer the new total.
              {opened.payment_status === "received" && " Their payment was already received."}
            </p>
          )}
        </Card>
        <div className="space-y-3 md:col-span-2">
          <FormError message={save.error ? errorText(save.error) : ""} />
          <div className="flex gap-3">
            <button disabled={save.busy} className={primaryButton}>
              {save.busy ? "Saving…" : "Save Order"}
            </button>
            <button type="button" onClick={onCancel} className={outlineButton}>
              Discard
            </button>
          </div>
        </div>
      </form>
    </>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between">
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);
