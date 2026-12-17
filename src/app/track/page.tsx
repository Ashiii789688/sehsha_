import type { Metadata } from "next";
import { getCatalog } from "@/server/catalog";
import { Track } from "@/shop/screens/TrackScreen";

export const metadata: Metadata = {
  title: "Track Order — SEHSHA",
  robots: { index: false },
};

// Products, prices and stock are read from the database on every visit.
export const dynamic = "force-dynamic";

export default async function Page() {
  return <Track fromServer={await getCatalog()} />;
}
