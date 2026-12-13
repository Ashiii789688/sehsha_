import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { LowStock } from "@/admin/components/LowStock";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryState } from "@/admin/components/QueryState";
import { StatTile } from "@/admin/components/StatTile";
import { formatPrice } from "@/shared/data/products";
import { backend } from "@/shared/backend";

export const Route = createFileRoute("/admin/")({ component: Dashboard });

function Dashboard() {
  const stats = useQuery({ queryKey: ["stats"], queryFn: () => backend.getStats() });
  const s = stats.data;
  const tiles = s
    ? ([
        {
          label: "Pending orders",
          value: s.pending,
          to: "/admin/orders",
          search: { status: "pending" },
        },
        { label: "All orders", value: s.orders, to: "/admin/orders" },
        {
          label: "Delivered sales (without refunds)",
          value: formatPrice(s.sales),
          to: "/admin/orders",
        },
        { label: "Delivered, not paid yet", value: formatPrice(s.unpaid), to: "/admin/orders" },
        { label: "New custom requests", value: s.newRequests, to: "/admin/requests" },
        {
          label: "Questions to answer",
          value: s.openQueries,
          to: "/admin/queries",
          search: { status: "open" },
        },
        { label: "Products", value: s.products, to: "/admin/products" },
        { label: "Subscribers", value: s.subscribers, to: "/admin/subscribers" },
      ] as const)
    : [];
  return (
    <>
      <PageTitle title="Dashboard" />
      <QueryState query={stats} empty="" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {tiles.map((t) => (
          <StatTile key={t.label} {...t} />
        ))}
      </div>
      <LowStock />
    </>
  );
}
