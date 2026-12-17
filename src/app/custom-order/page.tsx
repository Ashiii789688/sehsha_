import type { Metadata } from "next";
import { getCatalog } from "@/server/catalog";
import { CustomOrder } from "@/shop/screens/CustomOrderScreen";

export const metadata: Metadata = {
  title: "Custom Order — SEHSHA",
  description: "Abayas and dresses stitched to your measurements.",
};

// Products, prices and stock are read from the database on every visit.
export const dynamic = "force-dynamic";

export default async function Page() {
  return <CustomOrder fromServer={await getCatalog()} />;
}
