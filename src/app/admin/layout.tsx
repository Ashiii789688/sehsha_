import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminGate } from "@/admin/components/AdminGate";

export const metadata: Metadata = { title: "Admin — SEHSHA", robots: { index: false } };

export const dynamic = "force-dynamic";

// The gate only decides what is shown. Every admin API route checks the sign-in itself.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminGate>{children}</AdminGate>;
}
