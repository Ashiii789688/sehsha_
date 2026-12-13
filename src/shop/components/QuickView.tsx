import { Link } from "@tanstack/react-router";
import { Heart, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { useCart } from "@/shop/context/CartContext";
import { useWishlist } from "@/shop/context/WishlistContext";
import { categoryName, slotOf, type Category } from "@/shared/data/categories";
import type { SiteContent } from "@/shared/data/content";
import { formatPrice, type Product } from "@/shared/data/products";
import { MAX_QUANTITY } from "@/shared/lib/limits";
import { available } from "@/shared/lib/pricing";
import { SizeGuide } from "@/shop/components/SizeGuide";
import { firstVariant } from "@/shared/lib/variant";
import { useOverlay } from "@/shop/hooks/use-overlay";
import { outlineButton, primaryButton } from "@/shared/components/form";
import { SafeImage } from "@/shared/components/SafeImage";

export function QuickView({
  product: p,
  categories,
  sizeGuide,
  onClose,
}: {
  product: Product;
  categories: Category[];
  sizeGuide: SiteContent["sizes"];
  onClose: () => void;
}) {
  const { has, toggle, showToast } = useWishlist();
  const { add, lines } = useCart();
  const [size, setSize] = useState(() => firstVariant(p).size);
  const [color, setColor] = useState(() => firstVariant(p).color);
  const left = available(p, size, color);
  useOverlay(true, onClose);
  const saved = has(p.id);

  const addToCart = () => {
    const inCart =
      lines.find((l) => l.productId === p.id && l.size === size && l.color === color)?.quantity ??
      0;
    if (inCart >= Math.min(left, MAX_QUANTITY)) {
      showToast("Your cart already has as many of these as we can send");
    } else {
      add({ productId: p.id, size, color, quantity: 1 }, left);
      showToast("Added to your cart");
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={p.name}
        className="relative grid max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-card md:grid-cols-2"
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-ivory/90"
        >
          <X className="h-4 w-4" />
        </button>
        <SafeImage
          src={p.image}
          label={p.name}
          alt={p.name}
          className="aspect-square w-full md:aspect-[3/4]"
        />
        <div className="p-6 md:p-8">
          <p className="text-xs uppercase tracking-[0.2em] text-gold">
            {categoryName(categories, p.category)}
          </p>
          <h3 className="mt-2 font-display text-3xl">{p.name}</h3>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg">{formatPrice(p.price)}</span>
            {p.oldPrice && (
              <span className="text-sm text-muted-foreground line-through">
                {formatPrice(p.oldPrice)}
              </span>
            )}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{p.description}</p>
          {p.fabric && <p className="mt-2 text-sm">Fabric: {p.fabric}</p>}
          {p.sizes.length > 0 && (
            <>
              <p className="mt-6 text-xs uppercase tracking-widest">Size</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {p.sizes.map((s) => (
                  <button
                    key={s}
                    aria-pressed={size === s}
                    onClick={() => setSize(s)}
                    className={`h-10 min-w-10 rounded-full border px-2 text-sm ${size === s ? "border-espresso bg-espresso text-ivory" : "border-taupe"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}
          {p.sizes.length > 0 && <SizeGuide rows={sizeGuide} />}
          {p.colors.length > 0 && (
            <>
              <p className="mt-5 text-xs uppercase tracking-widest">Colour: {color}</p>
              <div className="mt-2 flex gap-2">
                {p.colors.map((c) => (
                  <button
                    key={c.name}
                    aria-label={c.name}
                    aria-pressed={color === c.name}
                    onClick={() => setColor(c.name)}
                    className={`h-8 w-8 rounded-full border-2 ${color === c.name ? "border-espresso" : "border-transparent"}`}
                  >
                    <span
                      className="block h-full w-full rounded-full border border-taupe"
                      style={{ backgroundColor: c.hex }}
                    />
                  </button>
                ))}
              </div>
            </>
          )}
          {left > 0 && left <= 3 && <p className="mt-4 text-sm text-rose">Only {left} left</p>}
          <button
            onClick={addToCart}
            disabled={left <= 0}
            className={`mt-8 w-full ${primaryButton}`}
          >
            {left > 0 ? "Add to Cart" : "Sold Out"}
          </button>
          <button
            onClick={() =>
              showToast(toggle(p.id) ? "Added to your wishlist ♡" : "Removed from wishlist")
            }
            className={`mt-3 flex w-full items-center justify-center gap-2 ${outlineButton}`}
          >
            <Heart className={`h-4 w-4 ${saved ? "fill-espresso" : ""}`} />
            {saved ? "Remove from Wishlist" : "Add to Wishlist"}
          </button>
          {slotOf(categories, p.category) && (
            <Link
              to="/look"
              search={{ items: p.id }}
              className="mt-3 flex items-center justify-center gap-2 text-sm text-gold underline"
            >
              <Sparkles className="h-4 w-4" /> Style this in Build Your Look
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
