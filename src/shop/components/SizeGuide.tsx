import type { SiteContent } from "@/shared/data/content";

export function SizeGuide({ rows }: { rows: SiteContent["sizes"] }) {
  if (!rows.length) return null;
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer underline">Size guide</summary>
      <table className="mt-2 w-full text-left">
        <thead className="text-xs uppercase text-muted-foreground">
          <tr>
            <th className="py-1">Size</th>
            <th>Bust (in)</th>
            <th>Waist (in)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ size, bust, waist }) => (
            <tr key={size} className="border-t border-border">
              <td className="py-1">{size}</td>
              <td>{bust}</td>
              <td>{waist}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
