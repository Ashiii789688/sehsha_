"use client";

import type { Catalog } from "@/shared/api/types";
import { useCatalog } from "@/shop/hooks/use-catalog";
import { usePopup } from "@/shop/hooks/use-popup";
import { Hero } from "@/shop/components/home/Hero";
import { ProductGrid } from "@/shop/components/home/ProductGrid";
import { Story } from "@/shop/components/home/Story";
import { StyleGuide } from "@/shop/components/home/StyleGuide";
import { QuickView } from "@/shop/components/QuickView";
import { Shell } from "@/shop/components/Shell";

export function Home({ fromServer }: { fromServer: Catalog }) {
  const { catalog } = useCatalog(fromServer);
  const { popup, open, close } = usePopup();
  const quick = catalog.products.find((p) => `product:${p.id}` === popup);
  return (
    <Shell catalog={catalog}>
      <Hero hero={catalog.content.hero} />
      <ProductGrid catalog={catalog} onOpen={(product) => open(`product:${product.id}`)} />
      <StyleGuide style={catalog.content.style} />
      <Story story={catalog.content.story} />
      {quick && (
        <QuickView
          product={quick}
          categories={catalog.categories}
          sizeGuide={catalog.content.sizes}
          onClose={close}
        />
      )}
    </Shell>
  );
}
