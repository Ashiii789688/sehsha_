import { createFileRoute } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useState } from "react";
import { backend } from "@/shared/backend";
import { lookSlots, slotOf, type LookSlot } from "@/shared/data/categories";
import { formatPrice } from "@/shared/data/products";
import { SafeImage } from "@/shared/components/SafeImage";
import { soldOut } from "@/shared/lib/pricing";
import { LookBoard } from "@/shop/components/look/LookBoard";
import { Shell } from "@/shop/components/Shell";
import { useCatalog } from "@/shop/hooks/use-catalog";
import { lookPieces, randomLook, toggleInLook } from "@/shop/lib/look";

export const Route = createFileRoute("/look")({
  head: () => ({
    meta: [
      { title: "Build Your Look — SEHSHA" },
      { name: "description", content: "Style an outfit, bag and jewellery together." },
    ],
  }),
  // ?items=a,b,c keeps the look in the address, so it can be shared.
  validateSearch: (search: Record<string, unknown>): { items?: string } =>
    typeof search["items"] === "string" ? { items: search["items"] } : {},
  loader: () => backend.fetchCatalog(),
  component: BuildYourLook,
});

function BuildYourLook() {
  const { catalog, ready } = useCatalog(Route.useLoaderData());
  const ids = Route.useSearch().items?.split(",") ?? [];
  const navigate = Route.useNavigate();
  const pieces = lookPieces(ids, catalog);
  const chosen = pieces.map((p) => p.product.id);

  const setLook = (next: string[]) =>
    navigate({
      search: next.length ? { items: next.join(",") } : {},
      replace: true,
      resetScroll: false,
    });

  const slots = lookSlots.filter((s) =>
    catalog.products.some((p) => slotOf(catalog.categories, p.category) === s.id),
  );
  const [active, setActive] = useState<LookSlot>("outfit");
  const options = catalog.products.filter((p) => slotOf(catalog.categories, p.category) === active);

  return (
    <Shell catalog={catalog}>
      <section className="mx-auto max-w-7xl px-5 pb-24 pt-8 md:px-10 md:pt-12 lg:pb-12">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.25em] text-gold">Your own stylist</p>
          <h1 className="mt-2 font-display text-4xl md:text-6xl">Build Your Look</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Pair an outfit with a bag and jewellery, and see it together before you buy.
          </p>
        </div>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[420px_1fr]">
          <div
            className={`lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto ${ready ? "" : "invisible"}`}
          >
            <LookBoard
              pieces={pieces}
              catalog={catalog}
              onRemove={(id) => setLook(chosen.filter((x) => x !== id))}
              onSurprise={() => setLook(randomLook(catalog))}
              onClear={() => setLook([])}
            />
          </div>

          <div className="min-w-0">
            <div className="flex gap-2 overflow-x-auto pb-2">
              {slots.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setActive(s.id)}
                  aria-pressed={active === s.id}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm ${active === s.id ? "border-espresso bg-espresso text-ivory" : "border-taupe"}`}
                >
                  {s.label}
                  {pieces.some((p) => p.slot === s.id) && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
              {options.map((p) => {
                const selected = chosen.includes(p.id);
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => setLook(toggleInLook(chosen, p, catalog))}
                      disabled={soldOut(p)}
                      aria-pressed={selected}
                      className={`w-full overflow-hidden rounded-2xl border-2 bg-card text-left shadow-soft transition hover:-translate-y-0.5 disabled:opacity-50 ${selected ? "border-gold" : "border-transparent"}`}
                    >
                      <SafeImage
                        src={p.image}
                        label={p.name}
                        alt=""
                        loading="lazy"
                        className="aspect-[3/4] w-full"
                      />
                      <span className="block p-3">
                        <span className="block truncate text-sm">{p.name}</span>
                        <span className="text-sm text-muted-foreground">
                          {soldOut(p) ? "Sold out" : formatPrice(p.price)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    </Shell>
  );
}
