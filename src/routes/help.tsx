import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { backend } from "@/shared/backend";
import { AskForm } from "@/shop/components/help/AskForm";
import { FindQueryForm } from "@/shop/components/help/FindQueryForm";
import { QueryThread } from "@/shop/components/help/QueryThread";
import { Shell } from "@/shop/components/Shell";
import { useCatalog } from "@/shop/hooks/use-catalog";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Ask Us — SEHSHA" },
      { name: "description", content: "Ask SEHSHA about sizes, orders or custom stitching." },
    ],
  }),
  // ?about=Order%20%231001 fills in the subject; ?q=701 opens "my replies".
  validateSearch: (search: Record<string, unknown>): { about?: string; q?: number } => ({
    ...(typeof search["about"] === "string" ? { about: search["about"].slice(0, 60) } : {}),
    ...(Number(search["q"]) > 0 ? { q: Number(search["q"]) } : {}),
  }),
  loader: () => backend.fetchCatalog(),
  component: Help,
});

function Help() {
  const { catalog } = useCatalog(Route.useLoaderData());
  const { about = "", q } = Route.useSearch();
  const [tab, setTab] = useState<"ask" | "find">(q ? "find" : "ask");
  const [opened, setOpened] = useState<{ queryNo: number; phone: string } | null>(null);
  const navigate = useNavigate({ from: Route.fullPath });
  const open = (queryNo: number, phone: string) => {
    setOpened({ queryNo, phone });
    // The number stays in the address, so a refresh does not lose it.
    void navigate({ search: { q: queryNo }, replace: true });
  };

  return (
    <Shell catalog={catalog}>
      <section className="mx-auto max-w-md px-5 py-10 md:py-16">
        <h1 className="text-center font-display text-4xl md:text-5xl">Ask Us</h1>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          Sizes, fabrics, an order or a custom design. We reply right here.
        </p>
        {opened ? (
          <div className="mt-8">
            <QueryThread {...opened} />
          </div>
        ) : (
          <>
            <div className="my-8 grid grid-cols-2 gap-2 rounded-full bg-sand/60 p-1 text-sm">
              {(
                [
                  ["ask", "New question"],
                  ["find", "My replies"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setTab(value)}
                  aria-pressed={tab === value}
                  className={`rounded-full py-2 ${tab === value ? "bg-card shadow-soft" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {tab === "ask" ? (
              <AskForm about={about} onSent={open} />
            ) : (
              <FindQueryForm queryNo={q?.toString() ?? ""} onFound={open} />
            )}
          </>
        )}
      </section>
    </Shell>
  );
}
