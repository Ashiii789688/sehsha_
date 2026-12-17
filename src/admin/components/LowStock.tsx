import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/shared/api";
import { Card } from "./Card";

const LOW = 2;

/** Sizes and colours that are about to run out. */
export function LowStock() {
  const catalog = useQuery({ queryKey: ["products"], queryFn: () => api.fetchCatalog() });
  const rows = (catalog.data?.products ?? []).flatMap((p) =>
    Object.entries(p.stock ?? {})
      .filter(([, left]) => left <= LOW)
      .map(([key, left]) => ({
        id: `${p.id}|${key}`,
        name: p.name,
        variant: key.split("|").filter(Boolean).join(" · "),
        left,
      })),
  );
  if (!rows.length) return null;
  return (
    <div className="mt-6">
      <Card>
        <h2 className="font-display text-2xl">Running low</h2>
        <ul className="mt-2 divide-y divide-border text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex justify-between gap-3 py-2">
              <span>
                {r.name} <span className="text-muted-foreground">{r.variant}</span>
              </span>
              <span className={r.left <= 0 ? "text-destructive" : ""}>{r.left} left</span>
            </li>
          ))}
        </ul>
        <Link href="/admin/products" className="mt-2 inline-block text-sm underline">
          Update stock
        </Link>
      </Card>
    </div>
  );
}
