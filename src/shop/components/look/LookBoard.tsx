import { Share2, Shuffle, Sparkles, X } from "lucide-react";
import { useRef, useState } from "react";
import type { Catalog, OrderLine } from "@/shared/backend/types";
import { lookSlots } from "@/shared/data/categories";
import { formatPrice } from "@/shared/data/products";
import { outlineButton, primaryButton } from "@/shared/components/form";
import { SafeImage } from "@/shared/components/SafeImage";
import { available, LOOK_PIECES, quote } from "@/shared/lib/pricing";
import { useCart } from "@/shop/context/CartContext";
import { useWishlist } from "@/shop/context/WishlistContext";
import { toLine, type LookPiece } from "@/shop/lib/look";

interface Props {
  pieces: LookPiece[];
  catalog: Catalog;
  onRemove: (id: string) => void;
  onSurprise: () => void;
  onClear: () => void;
}

/** The styled board: every chosen piece, the price, and the reward for completing it. */
export function LookBoard({ pieces, catalog, onRemove, onSurprise, onClear }: Props) {
  const { add } = useCart();
  const lastAdd = useRef(0);
  const { showToast } = useWishlist();
  const [choices, setChoices] = useState<Record<string, Partial<OrderLine>>>({});
  const lineFor = (p: LookPiece["product"]) => ({ ...toLine(p), ...choices[p.id] });

  const price = quote(
    pieces.map((p) => ({ product: p.product, quantity: 1 })),
    catalog.categories,
    catalog.settings,
  );
  const percent = catalog.settings.lookDiscount;
  const progress = Math.min(price.slots, LOOK_PIECES);

  const addAll = () => {
    const lines = pieces.map((p) => lineFor(p.product));
    const short = pieces.find((p, i) => available(p.product, lines[i]!.size, lines[i]!.color) <= 0);
    if (short) return showToast(`${short.product.name}: that choice is sold out`);
    // A double tap must not put the look in the cart twice.
    if (Date.now() - lastAdd.current < 1000) return;
    lastAdd.current = Date.now();
    for (const piece of pieces) {
      const line = lineFor(piece.product);
      add(line, available(piece.product, line.size, line.color));
    }
    showToast("Your look is in the cart ✨");
  };

  const share = () => {
    const link = window.location.href;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`Look what I styled at SEHSHA: ${link}`)}`,
      "_blank",
      "noopener",
    );
  };

  return (
    <div className="rounded-3xl bg-gradient-to-b from-sand/70 to-card p-4 shadow-soft md:p-6">
      {percent > 0 && (
        <div>
          <p className="flex items-center gap-2 text-sm">
            <Sparkles className="h-4 w-4 text-gold" />
            {progress === LOOK_PIECES
              ? `Look complete! ${percent}% off applied`
              : `Add ${LOOK_PIECES - progress} more for ${percent}% off`}
          </p>
          <div className="mt-2 flex gap-1.5" aria-hidden>
            {Array.from({ length: LOOK_PIECES }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i < progress ? "bg-gold" : "bg-taupe/40"}`}
              />
            ))}
          </div>
        </div>
      )}

      {pieces.length === 0 ? (
        <p className="py-10 text-center font-display text-2xl text-muted-foreground">
          Tap a piece to start your look
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-2">
          {pieces.map(({ slot, product }) => {
            const line = lineFor(product);
            const choose = (change: Partial<OrderLine>) =>
              setChoices({ ...choices, [product.id]: { ...choices[product.id], ...change } });
            return (
              <li key={product.id} className="look-pop relative rounded-2xl bg-card p-2">
                <SafeImage
                  src={product.image}
                  label={product.name}
                  alt={product.name}
                  className="aspect-[3/4] w-full rounded-xl"
                />
                <button
                  onClick={() => onRemove(product.id)}
                  aria-label={`Remove ${product.name} from the look`}
                  className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-ivory/90"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <p className="mt-2 text-[10px] uppercase tracking-widest text-gold">
                  {lookSlots.find((s) => s.id === slot)?.label}
                </p>
                <p className="truncate text-sm">{product.name}</p>
                <p className="text-sm font-medium">{formatPrice(product.price)}</p>
                <div className="mt-1 flex gap-1">
                  {product.sizes.length > 0 && (
                    <select
                      aria-label={`Size of ${product.name}`}
                      value={line.size}
                      onChange={(e) => choose({ size: e.target.value })}
                      className="min-w-0 flex-1 rounded-lg border border-taupe bg-card py-1 text-xs"
                    >
                      {product.sizes.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  )}
                  {product.colors.length > 1 && (
                    <select
                      aria-label={`Colour of ${product.name}`}
                      value={line.color}
                      onChange={(e) => choose({ color: e.target.value })}
                      className="min-w-0 flex-1 rounded-lg border border-taupe bg-card py-1 text-xs"
                    >
                      {product.colors.map((c) => (
                        <option key={c.name}>{c.name}</option>
                      ))}
                    </select>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4 flex items-baseline justify-between">
        <span className="text-sm">Your look</span>
        <span>
          {price.discount > 0 && (
            <span className="mr-2 text-sm text-muted-foreground line-through">
              {formatPrice(price.subtotal)}
            </span>
          )}
          <span className="font-display text-3xl">
            {formatPrice(price.subtotal - price.discount)}
          </span>
        </span>
      </div>
      <button onClick={addAll} disabled={!pieces.length} className={`mt-3 w-full ${primaryButton}`}>
        Add Whole Look to Cart
      </button>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button onClick={onSurprise} className={`flex items-center gap-2 ${outlineButton}`}>
          <Shuffle className="h-4 w-4" /> Surprise me
        </button>
        {pieces.length > 0 && (
          <>
            <button onClick={share} className={`flex items-center gap-2 ${outlineButton}`}>
              <Share2 className="h-4 w-4" /> Share
            </button>
            <button onClick={onClear} className={outlineButton}>
              Clear
            </button>
          </>
        )}
      </div>

      {/* On phones the board scrolls away, so keep the total and the button in reach. */}
      {pieces.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-border bg-card px-5 py-3 shadow-soft lg:hidden">
          <span className="text-sm">
            {pieces.length} piece{pieces.length > 1 ? "s" : ""} ·{" "}
            <strong>{formatPrice(price.subtotal - price.discount)}</strong>
          </span>
          <button onClick={addAll} className={primaryButton}>
            Add Look
          </button>
        </div>
      )}
    </div>
  );
}
