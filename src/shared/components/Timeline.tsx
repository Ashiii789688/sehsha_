import type { StatusEvent } from "@/shared/backend/types";

export const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Every status an order has had, oldest first. */
export function Timeline({ history }: { history: StatusEvent[] }) {
  return (
    <ol className="space-y-3 border-l-2 border-gold/40 pl-4">
      {history.map((event, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full bg-gold" />
          <p className="text-sm font-medium capitalize">{event.status}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(event.at)}</p>
        </li>
      ))}
    </ol>
  );
}
