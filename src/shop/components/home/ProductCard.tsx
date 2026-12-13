import { Heart } from "lucide-react";
import { SafeImage } from "@/shared/components/SafeImage";
import { formatPrice, type Product } from "@/shared/data/products";
import { soldOut } from "@/shared/lib/pricing";
import { useWishlist } from "@/shop/context/WishlistContext";

export function ProductCard({ p, onOpen }: { p: Product; onOpen: () => void }) {
  const { has, toggle } = useWishlist();
  const saved = has(p.id);
  return (
    <div
      onClick={onOpen}
      className="group h-full cursor-pointer overflow-hidden rounded-2xl bg-card shadow-soft"
    >
      <div className="relative overflow-hidden">
        <SafeImage
          src={p.image}
          label={p.name}
          alt={p.name}
          loading="lazy"
          width={768}
          height={1024}
          className="aspect-[3/4] w-full transition-transform duration-700 group-hover:scale-105"
        />
        {p.badge && (
          <span
            className={`absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] text-ivory ${p.badge === "New" ? "bg-gold" : "bg-rose"}`}
          >
            {p.badge}
          </span>
        )}
        {soldOut(p) && (
          <span className="absolute bottom-3 left-3 rounded-full bg-espresso px-3 py-1 text-[11px] text-ivory">
            Sold out
          </span>
        )}
        <button
          aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
          onClick={(e) => {
            e.stopPropagation();
            toggle(p.id);
          }}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-ivory/90"
        >
          <Heart className={`h-4 w-4 ${saved ? "fill-espresso" : ""}`} />
        </button>
      </div>
      <div className="p-3 md:p-4">
        <h3 className="font-display text-lg leading-tight md:text-xl">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="text-left"
          >
            {p.name}
          </button>
        </h3>
        <div className="mt-1 flex flex-wrap items-baseline gap-2 text-sm">
          <span>{formatPrice(p.price)}</span>
          {p.oldPrice && (
            <span className="text-xs text-muted-foreground line-through">
              {formatPrice(p.oldPrice)}
            </span>
          )}
        </div>
        <div className="mt-2 flex gap-1.5">
          {p.colors.map((c) => (
            <span
              key={c.name}
              title={c.name}
              className="h-3.5 w-3.5 rounded-full border border-taupe"
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
