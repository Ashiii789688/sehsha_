import type { ReactNode } from "react";

export const CenteredMessage = ({ children }: { children: ReactNode }) => (
  <div className="grid min-h-screen place-items-center bg-background px-5 font-body">
    <div className="w-full max-w-sm text-center">{children}</div>
  </div>
);
