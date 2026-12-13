import type { OrderStatus } from "@/shared/backend/types";

const colors: Record<OrderStatus, string> = {
  pending: "bg-gold text-ivory",
  confirmed: "bg-sand text-espresso",
  shipped: "bg-taupe text-espresso",
  delivered: "bg-espresso text-ivory",
  cancelled: "bg-destructive/10 text-destructive",
  returned: "bg-rose text-ivory",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs capitalize ${colors[status]}`}>{status}</span>
  );
}
