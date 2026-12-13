import { Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { primaryButton } from "@/shared/components/form";
import { SafeImage } from "@/shared/components/SafeImage";
import type { Catalog } from "@/shared/backend/types";
import { formatPrice } from "@/shared/data/products";
import { MAX_QUANTITY } from "@/shared/lib/limits";
import { LOOK_PIECES, quote } from "@/shared/lib/pricing";
import { useCart } from "@/shop/context/CartContext";
import { lineKey, priceCart } from "@/shop/lib/cart";
import { Drawer, EmptyDrawer } from "./Drawer";

interface Props {
  open: boolean;
  onClose: () => void;
  catalog: Catalog;
}

export function CartDrawer({ open, onClose, catalog }: Props) {
  const { lines, update, remove } = useCart();
  const { items, unavailable } = priceCart(lines, catalog.products);
  const { categories, settings } = catalog;
  const { subtotal, discount, slots } = quote(items, categories, settings);
  const missing = LOOK_PIECES - slots;
  return (
    <Drawer open={open} onClose={onClose} title="Your Cart">
      {items.length === 0 ? (
        <EmptyDrawer
          icon={<ShoppingBag className="h-8 w-8 text-taupe" />}
          text="Your cart is empty"
        />
      ) : (
        <>
          <ul className="flex-1 space-y-4 overflow-y-auto p-5">
            {items.map((i) => {
              const key = lineKey(i);
              return (
                <li key={key} className="flex gap-4">
                  <SafeImage
                    src={i.product.image}
                    label={i.product.name}
                    alt={i.product.name}
                    className="aspect-[3/4] w-20 shrink-0 rounded-xl text-xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-lg">{i.product.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {[i.size, i.color].filter(Boolean).join(" · ")}
                    </p>
                    <p className="text-sm">{formatPrice(i.lineTotal)}</p>
                    {i.quantity > i.left && (
                      <p className="text-xs text-destructive">
                        {i.left > 0 ? `Only ${i.left} left` : "Sold out, please remove it"}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-3">
                      <button
                        aria-label="Decrease quantity"
                        onClick={() => update(key, i.quantity - 1)}
                        className="grid h-8 w-8 place-items-center rounded-full border border-taupe"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center text-sm">{i.quantity}</span>
                      <button
                        aria-label="Increase quantity"
                        onClick={() => update(key, i.quantity + 1)}
                        disabled={i.quantity >= Math.min(i.left, MAX_QUANTITY)}
                        className="grid h-8 w-8 place-items-center rounded-full border border-taupe disabled:opacity-40"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => remove(key)}
                        className="ml-auto text-xs text-muted-foreground underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-border p-5">
            {settings.lookDiscount > 0 && missing > 0 && (
              <Link to="/look" replace className="mb-3 block text-xs text-gold underline">
                Add {missing} more kind{missing > 1 ? "s" : ""} of piece for {settings.lookDiscount}
                % off
              </Link>
            )}
            {unavailable > 0 && (
              <p className="mb-3 text-xs text-destructive">
                Some items in your cart are no longer sold.
              </p>
            )}
            <div className="mb-1 flex justify-between text-sm">
              <span>{discount ? "Subtotal after look discount" : "Subtotal"}</span>
              <span className="font-medium">{formatPrice(subtotal - discount)}</span>
            </div>
            <p className="mb-4 text-xs text-muted-foreground">
              {settings.deliveryCharge
                ? `Delivery ${formatPrice(settings.deliveryCharge)} is added at checkout.`
                : "Delivery is free."}
            </p>
            <Link to="/checkout" replace className={`block text-center ${primaryButton}`}>
              Checkout
            </Link>
          </div>
        </>
      )}
    </Drawer>
  );
}
