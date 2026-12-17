import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/shared/api";
import { outlineButton } from "@/shared/components/form";

const tabs = [
  { to: "/admin", label: "Dashboard" },
  { to: "/admin/products", label: "Products" },
  { to: "/admin/orders", label: "Orders" },
  { to: "/admin/categories", label: "Categories" },
  { to: "/admin/requests", label: "Custom Requests" },
  { to: "/admin/queries", label: "Queries" },
  { to: "/admin/subscribers", label: "Subscribers" },
  { to: "/admin/content", label: "Site Content" },
  { to: "/admin/settings", label: "Settings" },
] as const;

export function AdminHeader({ onSignOut }: { onSignOut: () => void }) {
  // Shows how many customers are waiting for a reply.
  const stats = useQuery({
    queryKey: ["stats"],
    queryFn: () => api.getStats(),
    refetchInterval: 30_000,
  });
  const waiting = stats.data?.openQueries ?? 0;
  const pathname = usePathname();
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="font-display text-xl tracking-[0.3em]">
          SEHSHA
        </Link>
        <div className="flex gap-2 whitespace-nowrap">
          <a href="/guide/index.html" target="_blank" className={outlineButton}>
            Help
          </a>
          <button onClick={onSignOut} className={outlineButton}>
            Sign out
          </button>
        </div>
      </div>
      <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-3">
        {tabs.map((t) => (
          <Link
            key={t.to}
            href={t.to}
            aria-current={pathname === t.to ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-sm ${pathname === t.to ? "bg-espresso text-ivory" : "hover:bg-sand"}`}
          >
            {t.label}
            {t.to === "/admin/queries" && waiting > 0 && (
              <span className="ml-2 rounded-full bg-gold px-2 py-0.5 text-xs text-ivory">
                {waiting}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </header>
  );
}
