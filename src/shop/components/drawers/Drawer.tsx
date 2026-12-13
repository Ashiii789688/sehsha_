import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { primaryButton } from "@/shared/components/form";
import { useOverlay } from "@/shop/hooks/use-overlay";

export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useOverlay(open, onClose);
  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden ${open ? "" : "pointer-events-none"}`}
      inert={!open}
    >
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-espresso/50 transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        aria-label={title}
        className={`absolute right-0 top-0 flex h-full w-full flex-col bg-card transition-transform duration-300 sm:w-[380px] ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between border-b border-border p-5">
          <h3 className="font-display text-2xl">{title}</h3>
          <button onClick={onClose} aria-label={`Close ${title}`} className="p-1">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}

export function EmptyDrawer({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
      {icon}
      <p className="font-display text-2xl">{text}</p>
      <Link to="/" hash="shop" replace className={primaryButton}>
        Start Exploring
      </Link>
    </div>
  );
}
