import type { ReactNode } from "react";
import type { Catalog } from "@/shared/backend/types";
import { useCart } from "@/shop/context/CartContext";
import { useWishlist } from "@/shop/context/WishlistContext";
import { usePopup } from "@/shop/hooks/use-popup";
import { priceCart } from "@/shop/lib/cart";
import { CartDrawer } from "./drawers/CartDrawer";
import { WishlistDrawer } from "./drawers/WishlistDrawer";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

/** Header, footer and drawers shared by every shop page. */
export function Shell({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  const { popup: drawer, open, close } = usePopup();
  const { lines } = useCart();
  const { ids } = useWishlist();
  // Count only what still exists, so the badges match what the drawers show.
  const cartCount = priceCart(lines, catalog.products).items.reduce((n, i) => n + i.quantity, 0);
  const wishlistCount = catalog.products.filter((p) => ids.includes(p.id)).length;

  return (
    <div className="min-h-screen overflow-x-clip bg-background font-body text-foreground">
      <Navbar
        wishlistCount={wishlistCount}
        cartCount={cartCount}
        onWishlist={() => open("wishlist")}
        onCart={() => open("cart")}
      />
      <main>{children}</main>
      <Footer contact={catalog.content.contact} />
      <WishlistDrawer open={drawer === "wishlist"} onClose={close} products={catalog.products} />
      <CartDrawer open={drawer === "cart"} onClose={close} catalog={catalog} />
    </div>
  );
}
