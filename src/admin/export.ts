import type { Order } from "@/shared/backend/types";
import { localDate } from "@/shared/lib/date";

/** Quotes a value, and stops Excel from running text a customer typed as a formula. */
export function csvCell(value: string | number) {
  const text = String(value);
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Excel drops the first 0 of a phone number unless it is told the cell is text. */
const phoneCell = (phone: string) => (/^\+?\d+$/.test(phone) ? `"=""${phone}"""` : csvCell(phone));

export function ordersCsv(orders: Order[]) {
  const head = [
    "Order",
    "Date",
    "Name",
    "Phone",
    "City",
    "Address",
    "Items",
    "Total",
    "Status",
    "Payment",
    "Tracking",
  ];
  const rows = orders.map((o) => [
    o.order_no,
    localDate(new Date(o.created_at)),
    o.customer_name,
    o.phone,
    o.city,
    o.address,
    o.order_items.map((i) => `${i.quantity}x ${i.name} ${i.size} ${i.color}`.trim()).join("; "),
    o.total,
    o.status,
    o.payment_status,
    o.tracking,
  ]);
  const cells = (row: (string | number)[], isOrder: boolean) =>
    row.map((value, i) => (isOrder && i === 3 ? phoneCell(String(value)) : csvCell(value)));
  return [cells(head, false), ...rows.map((row) => cells(row, true))]
    .map((row) => row.join(","))
    .join("\r\n");
}

export function downloadFile(name: string, text: string) {
  // The BOM makes Excel read non-English characters correctly.
  const url = URL.createObjectURL(new Blob(["﻿", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
