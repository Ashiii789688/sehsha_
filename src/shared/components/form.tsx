import type { ReactNode } from "react";

export const inputClass =
  "w-full min-w-0 rounded-xl border border-taupe bg-card px-4 py-3 text-base outline-none focus:border-espresso md:text-sm";

export const primaryButton =
  "rounded-full bg-espresso px-7 py-3 text-sm text-ivory transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

export const outlineButton =
  "rounded-full border border-taupe px-5 py-2.5 text-sm transition hover:bg-sand disabled:opacity-50";

export function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {message}
    </p>
  );
}
