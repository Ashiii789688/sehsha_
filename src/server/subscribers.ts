import type { Subscriber } from "@/shared/api/types";
import { changeOne, db } from "./db";
import { fail } from "./errors";

// The newsletter list.

export async function subscribe(email: string) {
  const address = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 120) {
    fail("Please enter a valid email address.");
  }
  await db().query("insert into public.subscribers (email) values ($1) on conflict do nothing", [
    address,
  ]);
}

export async function listSubscribers(): Promise<Subscriber[]> {
  const rows = await db().query<{ row: Subscriber }>(
    "select to_jsonb(s) as row from public.subscribers s order by created_at desc, email",
  );
  return rows.map((r) => r.row);
}

export const removeSubscriber = (email: string) =>
  changeOne(
    "delete from public.subscribers where email = $1",
    [email],
    "That email has already been removed.",
  );
