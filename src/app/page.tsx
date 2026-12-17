import type { Metadata } from "next";
import { getCatalog } from "@/server/catalog";
import { Home } from "@/shop/screens/HomeScreen";

export const metadata: Metadata = {
  title: "SEHSHA — Grace in Every Thread",
  description: "Thoughtfully designed modest wear: abayas, dresses, co-ord sets and accessories.",
  openGraph: {
    title: "SEHSHA — Grace in Every Thread",
    description: "Thoughtfully designed modest wear for the modern woman.",
    type: "website",
  },
};

// Products, prices and stock are read from the database on every visit.
export const dynamic = "force-dynamic";

export default async function Page() {
  return <Home fromServer={await getCatalog()} />;
}
