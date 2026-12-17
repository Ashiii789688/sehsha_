"use client";

import type { Catalog } from "@/shared/api/types";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AskForm } from "@/shop/components/help/AskForm";
import { FindQueryForm } from "@/shop/components/help/FindQueryForm";
import { QueryThread } from "@/shop/components/help/QueryThread";
import { Shell } from "@/shop/components/Shell";
import { useCatalog } from "@/shop/hooks/use-catalog";

export function Help({ fromServer }: { fromServer: Catalog }) {
  const { catalog } = useCatalog(fromServer);
  // ?about=Order%20%231001 fills in the subject; ?q=701 opens "my replies".
  const search = useSearchParams();
  const about = search.get("about")?.slice(0, 60) ?? "";
  const q = Number(search.get("q")) || undefined;
  const [tab, setTab] = useState<"ask" | "find">(q ? "find" : "ask");
  const [opened, setOpened] = useState<{ queryNo: number; phone: string } | null>(null);
  const open = (queryNo: number, phone: string) => {
    setOpened({ queryNo, phone });
    // The number stays in the address, so a refresh does not lose it.
    window.history.replaceState(null, "", `/help?q=${queryNo}`);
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
