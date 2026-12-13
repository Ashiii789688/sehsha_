import { createContext, useContext, type ReactNode } from "react";
import { useStored } from "@/shop/hooks/use-stored";
import { addLine, isCart, removeLine, setQuantity, type CartLine } from "@/shop/lib/cart";

interface Ctx {
  lines: CartLine[];
  ready: boolean;
  count: number;
  /** `max` is how many the shop has left of it. */
  add: (line: CartLine, max?: number) => void;
  update: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
}
const CartContext = createContext<Ctx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines, ready] = useStored<CartLine[]>("sehsha.cart", [], isCart);
  const value: Ctx = {
    lines,
    ready,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    add: (line, max) => setLines((p) => addLine(p, line, max)),
    update: (key, quantity) => setLines((p) => setQuantity(p, key, quantity)),
    remove: (key) => setLines((p) => removeLine(p, key)),
    clear: () => setLines(() => []),
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart outside provider");
  return c;
};
