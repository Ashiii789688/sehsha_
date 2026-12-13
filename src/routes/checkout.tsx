import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Field, FormError, inputClass, primaryButton } from "@/shared/components/form";
import { Shell } from "@/shop/components/Shell";
import { OrderSummary } from "@/shop/components/checkout/OrderSummary";
import { ThankYou } from "@/shop/components/checkout/ThankYou";
import { useCart } from "@/shop/context/CartContext";
import { priceCart } from "@/shop/lib/cart";
import { checkoutRef, rememberOrder } from "@/shop/lib/placed-order";
import { backend, isMock } from "@/shared/backend";
import { errorText } from "@/shared/backend/errors";
import { useBusy } from "@/shared/lib/single-flight";
import { useCatalog } from "@/shop/hooks/use-catalog";
import { quote } from "@/shared/lib/pricing";
import { checkoutSchema, firstError } from "@/shop/lib/validation";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Checkout — SEHSHA" }, { name: "robots", content: "noindex" }] }),
  // ?placed=1002 keeps the order number on screen after a refresh.
  validateSearch: (search: Record<string, unknown>): { placed?: number } =>
    Number(search["placed"]) > 0 ? { placed: Number(search["placed"]) } : {},
  loader: () => backend.fetchCatalog(),
  component: Checkout,
});

const empty = { name: "", phone: "", city: "", address: "", notes: "" };

function Checkout() {
  const { catalog, ready: catalogReady, reload } = useCatalog(Route.useLoaderData());
  const { placed } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { lines, ready, clear } = useCart();
  const loaded = ready && catalogReady;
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
        const no = await backend.placeOrder(parsed.data, order, {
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
        await navigate({ search: { placed: no }, replace: true });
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
        {placed ? (
          <ThankYou orderNo={placed} />
        ) : !loaded ? (
          <p className="text-center text-muted-foreground">Loading your cart…</p>
        ) : items.length === 0 ? (
          <div className="text-center">
            <h1 className="font-display text-4xl">Your cart is empty</h1>
            <FormError message={error} />
            <Link to="/" hash="shop" className={`mt-8 inline-block ${primaryButton}`}>
              Start Exploring
            </Link>
          </div>
        ) : (
          <>
            <h1 className="font-display text-4xl md:text-5xl">Checkout</h1>
            {isMock && (
              <p className="mt-4 rounded-xl bg-sand px-4 py-3 text-sm">
                Practice mode: orders stay in this browser only. They do not reach the shop.
              </p>
            )}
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
