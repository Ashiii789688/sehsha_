// What the browser remembers about checkout, so a weak connection or a refresh does not
// cause a second order or lose the order number.

const LAST = "sehsha.lastOrder";
const REF = "sehsha.checkoutRef";

export interface PlacedOrder {
  no: number;
  total: number;
  items: { name: string; quantity: number; amount: number }[];
}

/** The same reference while the same checkout is retried; a new one for anything else. */
export function checkoutRef(checkout: string): string {
  try {
    const saved = JSON.parse(sessionStorage.getItem(REF) ?? "null") as {
      checkout: string;
      ref: string;
    } | null;
    if (saved?.checkout === checkout) return saved.ref;
  } catch {
    // Unreadable: make a new one.
  }
  // crypto.randomUUID is missing on plain http, such as a phone testing over Wi-Fi.
  const ref = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  try {
    sessionStorage.setItem(REF, JSON.stringify({ checkout, ref }));
  } catch {
    // Private browsing: a retry is then not recognised, which is acceptable.
  }
  return ref;
}

export function rememberOrder(order: PlacedOrder) {
  try {
    localStorage.setItem(LAST, JSON.stringify(order));
    sessionStorage.removeItem(REF);
  } catch {
    // Storage full or blocked: the number is still in the address.
  }
}

export function recallOrder(no: number): PlacedOrder | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST) ?? "null") as PlacedOrder | null;
    return saved?.no === no && Array.isArray(saved.items) ? saved : null;
  } catch {
    return null;
  }
}
