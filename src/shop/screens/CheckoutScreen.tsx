"use client";

import type { Catalog } from "@/shared/api/types";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field, FormError, inputClass, primaryButton } from "@/shared/components/form";
import { Shell } from "@/shop/components/Shell";
import { OrderSummary } from "@/shop/components/checkout/OrderSummary";
import { ThankYou } from "@/shop/components/checkout/ThankYou";
import { useCart } from "@/shop/context/CartContext";
import { priceCart } from "@/shop/lib/cart";
import { checkoutRef, rememberOrder } from "@/shop/lib/placed-order";
import { api } from "@/shared/api";
import { errorText } from "@/shared/api/errors";
import { useBusy } from "@/shared/lib/single-flight";
import { useCatalog } from "@/shop/hooks/use-catalog";
import { quote } from "@/shared/lib/pricing";
import { checkoutSchema, firstError } from "@/shop/lib/validation";

const empty = { name: "", phone: "", city: "", address: "", notes: "" };

export function Checkout({ fromServer }: { fromServer: Catalog }) {
  const { catalog, reload } = useCatalog(fromServer);
  // ?placed=1002 keeps the order number on screen after a refresh.
  const placed = Number(useSearchParams().get("placed")) || 0;
  const { lines, ready, clear } = useCart();
  const { items, unavailable, short } = priceCart(lines, catalog.products);
  const price = quote(items, catalog.categories, catalog.settings);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [busy, run] = useBusy();

  const bind = (key: keyof typeof empty) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
    className: inputClass,
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = checkoutSchema.safeParse(form);
    if (!parsed.success) return setError(firstError(parsed.error));
    setError("");
    await run(async () => {
      try {
        const order = items.map(({ productId, size, color, quantity }) => ({
          productId,
          size,
          color,
          quantity,
        }));
        const no = await api.placeOrder(parsed.data, order, {
          total: price.total,
          ref: checkoutRef(JSON.stringify([parsed.data, order])),
        });
        rememberOrder({
          no,
          total: price.total,
          items: items.map((i) => ({
            name: [i.product.name, i.size, i.color].filter(Boolean).join(" · "),
            quantity: i.quantity,
            amount: i.lineTotal,
          })),
        });
        window.history.replaceState(null, "", `/checkout?placed=${no}`);
        clear();
        window.scrollTo({ top: 0 });
      } catch (err) {
        setError(errorText(err));
        // The shop refused it (price or stock changed): show what is true now.
        if ((err as { code?: string }).code === "P0001") await reload();
      }
    });
  };

  return (
    <Shell catalog={catalog}>
      <section className="mx-auto max-w-5xl px-5 py-10 md:px-10 md:py-16">
        {placed > 0 ? (
          <ThankYou orderNo={placed} />
        ) : !ready ? (
          <p className="text-center text-muted-foreground">Loading your cart…</p>
        ) : items.length === 0 ? (
          <div className="text-center">
            <h1 className="font-display text-4xl">Your cart is empty</h1>
            <FormError message={error} />
            <Link href="/#shop" className={`mt-8 inline-block ${primaryButton}`}>
              Start Exploring
            </Link>
          </div>
        ) : (
          <>
            <h1 className="font-display text-4xl md:text-5xl">Checkout</h1>
            {unavailable > 0 && (
              <p className="mt-4 rounded-xl bg-sand px-4 py-3 text-sm">
                Some items are no longer available and were left out of this order.
              </p>
            )}
            {short && (
              <p role="alert" className="mt-4 rounded-xl bg-sand px-4 py-3 text-sm">
                We do not have enough left of:{" "}
                {items
                  .filter((i) => i.quantity > i.left)
                  .map((i) => `${i.product.name} (${i.left} left)`)
                  .join(", ")}
                . Please change it in your cart.
              </p>
            )}
            <div className="mt-8 grid gap-8 md:grid-cols-[3fr_2fr]">
              <form onSubmit={submit} noValidate className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name">
                    <input {...bind("name")} autoComplete="name" maxLength={80} />
                  </Field>
                  <Field label="Phone">
                    <input
                      {...bind("phone")}
                      type="tel"
                      autoComplete="tel"
                      placeholder="03XX XXXXXXX"
                    />
                  </Field>
                </div>
                <Field label="City">
                  <input {...bind("city")} autoComplete="address-level2" maxLength={60} />
                </Field>
                <Field label="Full address">
                  <textarea
                    {...bind("address")}
                    rows={3}
                    autoComplete="street-address"
                    maxLength={300}
                  />
                </Field>
                <Field label="Notes (optional)">
                  <textarea {...bind("notes")} rows={2} maxLength={500} />
                </Field>
                <FormError message={error} />
                <button disabled={busy || short} className={`w-full ${primaryButton}`}>
                  {busy ? "Placing order…" : "Place Order — Cash on Delivery"}
                </button>
              </form>
              <OrderSummary items={items} price={price} />
            </div>
          </>
        )}
      </section>
    </Shell>
  );
}
