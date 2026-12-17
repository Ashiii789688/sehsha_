import type {
  CustomerQuery,
  Message,
  NewQuery,
  QueryStatus,
  TrackedQuery,
} from "@/shared/api/types";
import { normalPhone } from "@/shared/lib/phone";
import { firstError, querySchema } from "@/shop/lib/validation";
import { changeOne, db } from "./db";
import { fail } from "./errors";
import { findByPhone, limitPerHour } from "./guards";

// Questions from customers and the shop's replies.

function message(from: Message["from"], text: string): Message {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 1000) fail("Please write a message of up to 1000 characters.");
  return { from, text: trimmed, at: new Date().toISOString() };
}

/** Question numbers are random (set by the database), so nobody can guess another customer's. */
async function create(from: Message["from"], input: NewQuery, phone: string) {
  const [created] = await db().query<{ query_no: number }>(
    `insert into public.customer_queries (customer_name, phone, about, messages, status)
     values ($1, $2, $3, jsonb_build_array($4::text::jsonb), $5)
     returning query_no::int as query_no`,
    [
      input.name.trim(),
      phone,
      input.about.trim().slice(0, 60),
      JSON.stringify(message(from, input.text)),
      from === "customer" ? "open" : "answered",
    ],
  );
  return created!.query_no;
}

export async function askQuery(input: NewQuery) {
  // The same checks the form makes in the browser, made again here.
  const parsed = querySchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  await limitPerHour(
    "customer_queries",
    parsed.data.phone,
    5,
    "Too many questions from this number. Please try again later.",
  );
  return create("customer", parsed.data, parsed.data.phone);
}

export const trackQuery = (queryNo: number, rawPhone: string) =>
  findByPhone<TrackedQuery>(rawPhone, async (phone) => {
    const [found] = await db().query<TrackedQuery>(
      `select query_no::int as query_no, about, status, messages
       from public.customer_queries where query_no = $1 and phone = $2`,
      [queryNo, phone],
    );
    return found;
  });

export async function replyToQuery(queryNo: number, rawPhone: string, text: string) {
  const found = await trackQuery(queryNo, rawPhone);
  if (!found) return fail("No question matches that number and phone.");
  if (found.messages.length >= 50) fail("This conversation is full. Please ask a new question.");
  await db().query(
    `update public.customer_queries
     set messages = messages || $2::text::jsonb, status = 'open', updated_at = now()
     where query_no = $1`,
    [queryNo, JSON.stringify(message("customer", text))],
  );
}

export async function listQueries(): Promise<CustomerQuery[]> {
  const rows = await db().query<{ row: CustomerQuery }>(
    "select to_jsonb(q) as row from public.customer_queries q order by updated_at desc, id",
  );
  return rows.map((r) => r.row);
}

/** The shop writes first, for example about an order. */
export const messageCustomer = (input: NewQuery) =>
  create("shop", input, normalPhone(input.phone) || input.phone);

export const replyAsShop = (id: string, text: string) =>
  changeOne(
    `update public.customer_queries
     set messages = messages || $2::text::jsonb, status = 'answered', updated_at = now()
     where id = $1`,
    [id, JSON.stringify(message("shop", text))],
    "That conversation no longer exists.",
  );

export const setQueryStatus = (id: string, status: QueryStatus) =>
  changeOne(
    "update public.customer_queries set status = $2 where id = $1",
    [id, status],
    "That conversation no longer exists.",
  );

export const removeQuery = (id: string) =>
  changeOne(
    "delete from public.customer_queries where id = $1 and status = 'closed'",
    [id],
    "Close the conversation before deleting it.",
  );
