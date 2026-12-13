import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";
import type { Catalog } from "@/shared/backend/types";
import { inCategory, mainCategories, subCategories } from "@/shared/data/categories";
import type { Product } from "@/shared/data/products";
import { FadeUp } from "@/shop/components/FadeUp";
import { useHydrated } from "@/shop/hooks/use-hydrated";
import { ProductCard } from "./ProductCard";

const chip = (active: boolean) =>
  `rounded-full border px-5 py-2 text-sm transition ${active ? "border-espresso bg-espresso text-ivory" : "border-taupe hover:bg-sand"}`;

export function ProductGrid({
  catalog,
  ready,
  onOpen,
}: {
  catalog: Catalog;
  ready: boolean;
  onOpen: (p: Product) => void;
}) {
  const hydrated = useHydrated();
  const { products, categories } = catalog;
  const [main, setMain] = useState("");
  const [sub, setSub] = useState("");
  const [sort, setSort] = useState("featured");
  const [query, setQuery] = useState("");
  const subs = main ? subCategories(categories, main) : [];
  const q = query.trim().toLowerCase();
  const chosen = sub || main;
  const list = products.filter(
    (p) =>
      (!chosen || inCategory(categories, p.category, chosen)) &&
      (!q || `${p.name} ${p.description} ${p.fabric ?? ""}`.toLowerCase().includes(q)),
  );
  if (sort === "low") list.sort((a, b) => a.price - b.price);
  if (sort === "high") list.sort((a, b) => b.price - a.price);
  return (
    <section id="shop" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-16 md:px-10 md:py-24">
      <FadeUp className="text-center">
        <h2 className="font-display text-4xl md:text-5xl">The Collection</h2>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {[{ id: "", name: "All" }, ...mainCategories(categories)].map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setMain(c.id);
                setSub("");
              }}
              aria-pressed={main === c.id}
              className={chip(main === c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
        {subs.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {[{ id: "", name: "Everything" }, ...subs].map((c) => (
              <button
                key={c.id}
                onClick={() => setSub(c.id)}
                aria-pressed={sub === c.id}
                className={`${chip(sub === c.id)} !py-1.5 text-xs`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
        <div inert={!hydrated} className="mx-auto mt-4 flex max-w-lg gap-2 inert:opacity-60">
          <label className="relative block min-w-0 flex-1">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products"
              aria-label="Search products"
              className="w-full rounded-full border border-taupe bg-card py-2.5 pl-10 pr-4 text-base outline-none focus:border-espresso md:text-sm"
            />
          </label>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="shrink-0 rounded-full border border-taupe bg-card px-3 text-sm"
          >
            <option value="featured">Featured</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
          </select>
        </div>
      </FadeUp>
      {list.length === 0 && (
        <p className="mt-10 text-center text-muted-foreground">No products found.</p>
      )}
      <div
        className={`mt-10 grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4 ${ready ? "" : "invisible"}`}
      >
        {list.map((p, i) => (
          <FadeUp key={p.id} delay={(i % 4) * 60}>
            <ProductCard p={p} onOpen={() => onOpen(p)} />
          </FadeUp>
        ))}
      </div>
      <p className="mt-10 text-center text-sm text-muted-foreground">
        Want it in your own measurements?{" "}
        <Link to="/custom-order" className="text-espresso underline">
          Order a custom piece
        </Link>
      </p>
    </section>
  );
}
