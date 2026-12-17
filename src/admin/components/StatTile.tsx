import Link from "next/link";
import { Card } from "./Card";

interface Props {
  label: string;
  value: string | number;
  to: string;
  search?: Record<string, string>;
}

export function StatTile({ label, value, to, search }: Props) {
  return (
    <Link href={search ? `${to}?${new URLSearchParams(search)}` : to}>
      <Card>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
        <p className="mt-2 font-display text-3xl">{value}</p>
      </Card>
    </Link>
  );
}
