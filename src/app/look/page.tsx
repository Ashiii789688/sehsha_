import type { Metadata } from "next";
import { getCatalog } from "@/server/catalog";
import { BuildYourLook } from "@/shop/screens/LookScreen";

export const metadata: Metadata = {
  title: "Build Your Look — SEHSHA",
  description: "Style an outfit, bag and jewellery together.",
};

// Products, prices and stock are read from the database on every visit.
export const dynamic = "force-dynamic";

export default async function Page() {
  return <BuildYourLook fromServer={await getCatalog()} />;
}
