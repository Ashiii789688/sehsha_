import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { useStored } from "@/shop/hooks/use-stored";

interface Ctx {
  ids: string[];
  has: (id: string) => boolean;
  toggle: (id: string) => boolean; // returns new saved state
  remove: (id: string) => void;
  toast: string | null;
  showToast: (msg: string) => void;
}
const WishlistContext = createContext<Ctx | null>(null);

const isIds = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useStored<string[]>("sehsha.wishlist", [], isIds);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const has = (id: string) => ids.includes(id);
  const toggle = (id: string) => {
    const saved = !ids.includes(id);
    setIds((p) => (saved ? [...p, id] : p.filter((x) => x !== id)));
    return saved;
  };
  const remove = (id: string) => setIds((p) => p.filter((x) => x !== id));
  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 2500);
  };

  return (
    <WishlistContext.Provider value={{ ids, has, toggle, remove, toast, showToast }}>
      {children}
    </WishlistContext.Provider>
  );
}

export const useWishlist = () => {
  const c = useContext(WishlistContext);
  if (!c) throw new Error("useWishlist outside provider");
  return c;
};
