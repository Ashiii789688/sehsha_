import { createFileRoute } from "@tanstack/react-router";
import { backend } from "@/shared/backend";
import { useCatalog } from "@/shop/hooks/use-catalog";
import { usePopup } from "@/shop/hooks/use-popup";
import { Hero } from "@/shop/components/home/Hero";
import { ProductGrid } from "@/shop/components/home/ProductGrid";
import { Story } from "@/shop/components/home/Story";
import { StyleGuide } from "@/shop/components/home/StyleGuide";
import { QuickView } from "@/shop/components/QuickView";
import { Shell } from "@/shop/components/Shell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SEHSHA — Grace in Every Thread" },
      {
        name: "description",
        content: "Thoughtfully designed modest wear: abayas, dresses, co-ord sets and accessories.",
      },
      { property: "og:title", content: "SEHSHA — Grace in Every Thread" },
      {
        property: "og:description",
        content: "Thoughtfully designed modest wear for the modern woman.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  // Runs on the server for the first visit, so products are in the first HTML.
  loader: () => backend.fetchCatalog(),
  staleTime: 30_000,
  component: Home,
});

function Home() {
  const { catalog, ready } = useCatalog(Route.useLoaderData());
  const { popup, open, close } = usePopup();
  const quick = catalog.products.find((p) => `product:${p.id}` === popup);
  return (
    <Shell catalog={catalog}>
      <Hero hero={catalog.content.hero} />
      <ProductGrid
        catalog={catalog}
        ready={ready}
        onOpen={(product) => open(`product:${product.id}`)}
      />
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
