import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Card } from "@/admin/components/Card";
import { OrderDetails } from "@/admin/components/orders/OrderDetails";
import { OrderForm } from "@/admin/components/orders/OrderForm";
import { StatusBadge } from "@/admin/components/orders/StatusBadge";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryState } from "@/admin/components/QueryState";
import { downloadFile, ordersCsv } from "@/admin/export";
import { formatDate } from "@/admin/format";
import { backend } from "@/shared/backend";
import { localDate } from "@/shared/lib/date";
import { orderStatuses } from "@/shared/backend/types";
import { inputClass, outlineButton, primaryButton } from "@/shared/components/form";
import { formatPrice } from "@/shared/data/products";

export const Route = createFileRoute("/admin/orders")({
  validateSearch: (search: Record<string, unknown>): { status?: string } =>
    typeof search["status"] === "string" ? { status: search["status"] } : {},
  component: Orders,
});

function Orders() {
  const orders = useQuery({
    queryKey: ["orders"],
    queryFn: () => backend.listOrders(),
    refetchInterval: 30_000, // new orders appear without reloading
  });
  const catalog = useQuery({ queryKey: ["products"], queryFn: () => backend.fetchCatalog() });
  // An order's id, or its number just after writing it down.
  const [openId, setOpenId] = useState<string | number | null>(null);
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState(Route.useSearch().status ?? "all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");

  const all = orders.data ?? [];
  const open = all.find((o) => o.id === openId || o.order_no === openId);
  if (adding && catalog.data) {
    return (
      <OrderForm
        order={null}
        shop={catalog.data}
        onDone={(orderNo) => {
          setOpenId(orderNo);
          setAdding(false);
        }}
        onCancel={() => setAdding(false)}
      />
    );
  }
  if (open) {
    return (
      <OrderDetails
        key={open.id}
        order={open}
        shop={catalog.data}
        earlier={all.filter((o) => o.phone === open.phone && o.id !== open.id)}
        onBack={() => setOpenId(null)}
        onOpen={setOpenId}
      />
    );
  }

  const q = search.trim().toLowerCase().replace(/^#/, "");
  const list = all.filter(
    (o) =>
      (status === "all" || o.status === status) &&
      (!from || localDate(new Date(o.created_at)) >= from) &&
      (!q || `${o.order_no} ${o.customer_name} ${o.phone} ${o.city}`.toLowerCase().includes(q)),
  );
  const value = list
    .filter((o) => o.status !== "cancelled" && o.status !== "returned")
    .reduce((sum, o) => sum + o.total, 0);

  return (
    <>
      <PageTitle title="Order History">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setAdding(true)}
            disabled={!catalog.data}
            className={primaryButton}
          >
            Add Order
          </button>
          <button
            onClick={() => downloadFile("sehsha-orders.csv", ordersCsv(list))}
            disabled={!list.length}
            className={outlineButton}
          >
            Download for Excel
          </button>
        </div>
      </PageTitle>
      <div className="grid gap-3 sm:grid-cols-3">
        <input
          type="search"
          aria-label="Search orders"
          placeholder="Order no, name, phone or city"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={inputClass}
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={`${inputClass} capitalize`}
        >
          <option value="all">All statuses</option>
          {orderStatuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Orders from date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className={inputClass}
        />
      </div>
      <p className="my-3 text-sm text-muted-foreground">
        {list.length} orders · {formatPrice(value)} (without cancelled and returned)
      </p>
      <QueryState query={orders} empty="No orders yet." />
      <div className="space-y-2">
        {list.map((o) => (
          <Card key={o.id}>
            <button
              onClick={() => setOpenId(o.id)}
              className="flex w-full flex-wrap items-center justify-between gap-2 text-left"
            >
              <span className="min-w-0">
                <span className="font-display text-xl">#{o.order_no}</span>{" "}
                <span className="text-sm">{o.customer_name}</span>
                <span className="block text-xs text-muted-foreground">
                  {formatDate(o.created_at)} · {o.city} ·{" "}
                  {o.order_items.reduce((n, i) => n + i.quantity, 0)} items
                  {o.payment_status === "received" && " · paid"}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="text-sm font-medium">{formatPrice(o.total)}</span>
                <StatusBadge status={o.status} />
              </span>
            </button>
          </Card>
        ))}
      </div>
    </>
  );
}
