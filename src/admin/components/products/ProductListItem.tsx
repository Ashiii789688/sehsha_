import { Card } from "@/admin/components/Card";
import { outlineButton } from "@/shared/components/form";
import { SafeImage } from "@/shared/components/SafeImage";
import { formatPrice, type Product } from "@/shared/data/products";
import { soldOut } from "@/shared/lib/pricing";

interface Props {
  product: Product;
  categoryLabel: string;
  onEdit: () => void;
  onDelete: () => void;
}

export function ProductListItem({ product: p, categoryLabel, onEdit, onDelete }: Props) {
  const pieces = p.stock && Object.values(p.stock).reduce((sum, n) => sum + n, 0);
  return (
    <Card>
      <div className="flex gap-4">
        <SafeImage
          src={p.image}
          label={p.name}
          alt=""
          loading="lazy"
          className="aspect-[3/4] w-20 shrink-0 rounded-xl text-xs"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xl">{p.name}</p>
          <p className="text-xs text-muted-foreground">
            {categoryLabel} ·{" "}
            {soldOut(p) ? "Sold out" : pieces === null ? "Available" : `${pieces} in stock`}
          </p>
          <p className="text-sm">{formatPrice(p.price)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button onClick={onEdit} className={outlineButton}>
              Edit
            </button>
            <button
              onClick={() => window.confirm(`Delete "${p.name}"?`) && onDelete()}
              className={`${outlineButton} text-destructive`}
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}
