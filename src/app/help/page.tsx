import type { Metadata } from "next";
import { getCatalog } from "@/server/catalog";
import { Help } from "@/shop/screens/HelpScreen";

export const metadata: Metadata = {
  title: "Ask Us — SEHSHA",
  description: "Ask SEHSHA about sizes, orders or custom stitching.",
};

// Products, prices and stock are read from the database on every visit.
export const dynamic = "force-dynamic";

export default async function Page() {
  return <Help fromServer={await getCatalog()} />;
}
