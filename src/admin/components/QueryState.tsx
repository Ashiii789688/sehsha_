import { outlineButton } from "@/shared/components/form";

/** Loading, error and empty states for a list. */
export function QueryState({
  query,
  empty,
}: {
  query: { isPending: boolean; error: unknown; refetch: () => unknown; data?: unknown };
  empty: string;
}) {
  if (query.isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (query.error)
    return (
      <div role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
        Could not load. {(query.error as Error).message}
        <button onClick={() => query.refetch()} className={`ml-3 ${outlineButton}`}>
          Retry
        </button>
      </div>
    );
  if (Array.isArray(query.data) && query.data.length === 0)
    return <p className="text-muted-foreground">{empty}</p>;
  return null;
}
