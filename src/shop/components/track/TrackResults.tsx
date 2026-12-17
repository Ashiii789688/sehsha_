import Link from "next/link";
import type { ReactNode } from "react";
import type { RequestStatus, TrackedOrder, TrackedRequest } from "@/shared/api/types";
import { Timeline } from "@/shared/components/Timeline";
import { formatPrice } from "@/shared/data/products";

const requestStatusText: Record<RequestStatus, string> = {
  new: "We are checking your request",
  quoted: "Your price is ready",
  confirmed: "Confirmed",
  stitching: "Being stitched",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

function ResultCard({
  title,
  about,
  ask,
  children,
}: {
  title: string;
  about: string;
  ask: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-8 break-words rounded-2xl bg-card p-5 shadow-soft">
      <p className="font-display text-2xl">{title}</p>
      {children}
      <Link
        href={`/help?about=${encodeURIComponent(about)}`}
        className="mt-4 inline-block text-sm underline"
      >
        {ask}
      </Link>
    </div>
  );
}

export function OrderResult({ order }: { order: TrackedOrder }) {
  return (
    <ResultCard
      title={`Order #${order.order_no}`}
      about={`Order #${order.order_no}`}
      ask="Question about this order? Ask us"
    >
      <p className="mb-4 text-sm">Total {formatPrice(order.total)} · Cash on delivery</p>
      <Timeline history={order.history} />
      {order.tracking && (
        <p className="mt-4 text-sm">
          {order.courier || "Courier"} tracking: <strong>{order.tracking}</strong>
        </p>
      )}
    </ResultCard>
  );
}

export function RequestResult({ request: r }: { request: TrackedRequest }) {
  return (
    <ResultCard
      title={`Custom request #${r.request_no}`}
      about={`Custom request #${r.request_no}`}
      ask={
        r.status === "quoted"
          ? "Happy with the price? Message us to confirm"
          : "Question about this request? Ask us"
      }
    >
      <p className="text-sm text-muted-foreground">
        {r.garment} · {r.fabric} · {r.color}
      </p>
      <p className="mt-4 font-medium">{requestStatusText[r.status]}</p>
      {r.price !== null ? (
        <p className="mt-1 text-lg">Price {formatPrice(r.price)}</p>
      ) : (
        r.status === "new" && (
          <p className="mt-1 text-sm">We will add the price here once we have worked it out.</p>
        )
      )}
      {r.needed_by && <p className="mt-1 text-sm">You need it by {r.needed_by}</p>}
    </ResultCard>
  );
}
