import { formatPrice } from "@/shared/data/products";
import type { quote } from "@/shared/lib/pricing";
import { lineKey, type priceCart } from "@/shop/lib/cart";

type Cart = ReturnType<typeof priceCart>;

export function OrderSummary({
  items,
  price,
}: {
  items: Cart["items"];
  price: ReturnType<typeof quote>;
}) {
  return (
    <aside className="order-first h-fit rounded-2xl bg-card p-5 shadow-soft md:order-none">
      <h2 className="font-display text-2xl">Your order</h2>
      <ul className="mt-4 space-y-3 text-sm">
        {items.map((i) => (
          <li key={lineKey(i)} className="flex justify-between gap-4">
            <span className="min-w-0">
              {i.quantity} × {i.product.name}
              <span className="block text-xs text-muted-foreground">
                {[i.size, i.color].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="shrink-0">{formatPrice(i.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1 border-t border-border pt-4 text-sm">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatPrice(price.subtotal)}</dd>
        </div>
        {price.discount > 0 && (
          <div className="flex justify-between text-gold">
            <dt>Complete-look discount</dt>
            <dd>− {formatPrice(price.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt>Delivery</dt>
          <dd>{price.delivery ? formatPrice(price.delivery) : "Free"}</dd>
        </div>
        <div className="flex justify-between pt-2 text-base font-medium">
          <dt>Total</dt>
          <dd>{formatPrice(price.total)}</dd>
        </div>
      </dl>
    </aside>
  );
}
