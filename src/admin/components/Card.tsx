import type { ReactNode } from "react";

export const Card = ({ children }: { children: ReactNode }) => (
  <div className="rounded-2xl bg-card p-4 shadow-soft md:p-5">{children}</div>
);
