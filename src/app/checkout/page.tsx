import type { Metadata } from "next";
import { getCatalog } from "@/server/catalog";
import { Checkout } from "@/shop/screens/CheckoutScreen";

export const metadata: Metadata = {
  title: "Checkout — SEHSHA",
  robots: { index: false },
};

// Products, prices and stock are read from the database on every visit.
export const dynamic = "force-dynamic";

export default async function Page() {
  return <Checkout fromServer={await getCatalog()} />;
}
