import { normalPhone } from "@/shared/lib/phone";
import { db } from "./db";
import { AppError, fail } from "./errors";

// Stops flooding and guessing.

/** Refuses a phone that has already sent `max` of these in the last hour. */
export async function limitPerHour(
  table: "custom_requests" | "customer_queries",
  phone: string,
  max: number,
  message: string,
) {
  const [sent] = await db().query<{ n: number }>(
    `select count(*)::int as n from public.${table}
     where phone = $1 and created_at > now() - interval '1 hour'`,
    [phone],
  );
  if (sent!.n >= max) fail(message);
}

// Wrong tries are kept in the `lookup_failures` table. Its `phone` column holds whatever
// was being guessed: a phone number, or a sign-in.

async function wrongTries(key: string, minutes: number) {
  const [row] = await db().query<{ n: number }>(
    `select count(*)::int as n from public.lookup_failures
     where phone = $1 and at > now() - make_interval(mins => $2)`,
    [key, minutes],
  );
  return row!.n;
}

async function noteWrongTry(key: string) {
  await db().query("delete from public.lookup_failures where at < now() - interval '1 day'");
  await db().query("insert into public.lookup_failures (phone) values ($1)", [key]);
}

/**
 * Customers have no account: they open an order or question with its number and their phone.
 * After 20 wrong tries in an hour for one phone it stops answering, so numbers cannot be guessed.
 */
export async function findByPhone<T>(
  rawPhone: string,
  find: (phone: string) => Promise<T | undefined>,
): Promise<T | null> {
  const phone = normalPhone(rawPhone);
  if (!phone) return null;
  if ((await wrongTries(phone, 60)) >= 20) {
    fail("Too many wrong tries. Please try again in an hour.");
  }
  const found = await find(phone);
  if (found) return found;
  await noteWrongTry(phone);
  return null;
}

/**
 * After 10 wrong passwords for one email from one place, sign-in pauses for 15 minutes.
 * Returns the function to call when the password turns out to be wrong.
 */
export async function guardSignIn(from: string, email: string) {
  const key = `sign-in:${from}:${email.trim().toLowerCase()}`;
  if ((await wrongTries(key, 15)) >= 10) {
    throw new AppError("Too many wrong tries. Please try again in 15 minutes.", 429);
  }
  return () => noteWrongTry(key);
}
