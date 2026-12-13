import { formatDate } from "@/admin/format";
import type { Order } from "@/shared/backend/types";
import { formatPrice } from "@/shared/data/products";

/** Invisible on screen; it is the only thing printed (see .print-invoice in styles.css). */
export function Invoice({ order: o }: { order: Order }) {
  return (
    <div className="print-invoice hidden print:block">
      <h1 className="font-display text-3xl tracking-[0.3em]">SEHSHA</h1>
      <p>
        Invoice for order #{o.order_no} · {formatDate(o.created_at)}
      </p>
      <p className="mt-4">
        {o.customer_name}
        <br />
        {o.phone}
        <br />
        {o.address}, {o.city}
      </p>
      <table className="mt-4 w-full text-left">
        <thead>
          <tr className="border-b border-espresso">
            <th>Item</th>
            <th>Qty</th>
            <th className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {o.order_items.map((i) => (
            <tr key={i.id}>
              <td>
                {i.name} {[i.size, i.color].filter(Boolean).join(" · ")}
              </td>
              <td>{i.quantity}</td>
              <td className="text-right">{formatPrice(i.price * i.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-right">
        Subtotal: {formatPrice(o.subtotal)}
        <br />
        Discount: {formatPrice(o.discount)}
        <br />
        Delivery: {formatPrice(o.delivery)}
        <br />
        <strong>
          Total ({o.payment_status === "received" ? "paid" : "cash on delivery"}):{" "}
          {formatPrice(o.total)}
        </strong>
      </p>
    </div>
  );
}
