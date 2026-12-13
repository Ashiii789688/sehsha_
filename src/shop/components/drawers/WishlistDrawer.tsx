import { Heart, X } from "lucide-react";
import { SafeImage } from "@/shared/components/SafeImage";
import { formatPrice, type Product } from "@/shared/data/products";
import { useWishlist } from "@/shop/context/WishlistContext";
import { Drawer, EmptyDrawer } from "./Drawer";

interface Props {
  open: boolean;
  onClose: () => void;
  products: Product[];
}

export function WishlistDrawer({ open, onClose, products }: Props) {
  const { ids, remove } = useWishlist();
  const items = products.filter((p) => ids.includes(p.id));
  return (
    <Drawer open={open} onClose={onClose} title={`Wishlist (${items.length})`}>
      {items.length === 0 ? (
        <EmptyDrawer
          icon={<Heart className="h-8 w-8 text-taupe" />}
          text="Your wishlist is empty"
        />
      ) : (
        <ul className="flex-1 space-y-4 overflow-y-auto p-5">
          {items.map((p) => (
            <li key={p.id} className="flex items-center gap-4">
              <SafeImage
                src={p.image}
                label={p.name}
                alt={p.name}
                className="aspect-[3/4] w-20 shrink-0 rounded-xl text-xs"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-lg">{p.name}</p>
                <p className="text-sm">{formatPrice(p.price)}</p>
              </div>
              <button
                onClick={() => remove(p.id)}
                aria-label={`Remove ${p.name}`}
                className="p-2 text-muted-foreground hover:text-espresso"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}
