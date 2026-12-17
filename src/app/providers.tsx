"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { CartProvider } from "@/shop/context/CartContext";
import { useWishlist, WishlistProvider } from "@/shop/context/WishlistContext";

function Toast() {
  const { toast } = useWishlist();
  if (!toast) return null;
  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 z-[70] w-max max-w-[90vw] -translate-x-1/2 rounded-full bg-espresso px-6 py-3 text-center text-sm text-ivory shadow-soft"
    >
      {toast}
    </div>
  );
}

/** What every page shares: the data cache, the wishlist and the cart. */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <WishlistProvider>
        <CartProvider>
          {children}
          <Toast />
        </CartProvider>
      </WishlistProvider>
    </QueryClientProvider>
  );
}
