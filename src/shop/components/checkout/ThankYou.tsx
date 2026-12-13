import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { primaryButton } from "@/shared/components/form";
import { formatPrice } from "@/shared/data/products";
import { recallOrder, type PlacedOrder } from "@/shop/lib/placed-order";

export function ThankYou({ orderNo }: { orderNo: number }) {
  // Read after mounting: the server cannot see the browser's storage.
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  useEffect(() => setOrder(recallOrder(orderNo)), [orderNo]);

  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="font-display text-4xl">Thank you</h1>
      <p className="mt-4">
        Your order <strong>#{orderNo}</strong> has been placed.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        Please keep this number. We will call you to confirm. Payment is cash on delivery.
      </p>
      {order && (
        <div className="mt-6 rounded-2xl bg-card p-5 text-left text-sm shadow-soft">
          <ul className="space-y-2">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">
                  {item.quantity} × {item.name}
                </span>
                <span className="shrink-0">{formatPrice(item.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between border-t border-border pt-3 font-medium">
            <span>Total (with delivery)</span>
            <span>{formatPrice(order.total)}</span>
          </p>
        </div>
      )}
      <Link to="/track" search={{ order: orderNo }} className="mt-4 block text-sm underline">
        Track this order
      </Link>
      <Link to="/" className={`mt-8 inline-block ${primaryButton}`}>
        Continue Shopping
      </Link>
    </div>
  );
}
