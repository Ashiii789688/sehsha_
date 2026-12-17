import type { CustomRequest, NewRequest, RequestChanges, TrackedRequest } from "@/shared/api/types";
import { MAX_PRICE } from "@/shared/lib/limits";
import { customSchema, firstError } from "@/shop/lib/validation";
import { changeOne, db } from "./db";
import { dbCode, fail } from "./errors";
import { findByPhone, limitPerHour } from "./guards";
import { referencePhotoLink, uploadPhoto } from "./storage";

// Custom stitching requests.

export async function submitRequest(request: NewRequest, photo: Blob | null) {
  // The same checks the form makes in the browser, made again here.
  const parsed = customSchema.safeParse({ ...request, ...request.measurements });
  if (!parsed.success) return fail(firstError(parsed.error));
  const { length, bust, shoulder, sleeve, neededBy, ...form } = parsed.data;
  const latest = new Date(Date.now() + 730 * 86_400_000).toISOString().slice(0, 10);
  if (neededBy && (!/^\d{4}-\d{2}-\d{2}$/.test(neededBy) || neededBy > latest)) {
    fail("Please choose a nearer date.");
  }

  await limitPerHour(
    "custom_requests",
    form.phone,
    3,
    "Too many requests from this number. Please try again later.",
  );

  // Uploaded only after everything else has passed, so refused requests leave no photos.
  const path = photo ? await uploadPhoto("custom-references", photo) : null;
  const [created] = await db().query<{ request_no: number }>(
    `insert into public.custom_requests
       (customer_name, phone, city, garment, fabric, color, measurements, notes, needed_by,
        reference_path)
     values ($1, $2, $3, $4, $5, $6, $7::text::jsonb, $8, $9, $10)
     returning request_no::int as request_no`,
    [
      form.name,
      form.phone,
      form.city,
      form.garment,
      form.fabric,
      form.color,
      JSON.stringify({ length, bust, shoulder, sleeve }),
      form.notes,
      neededBy || null,
      path,
    ],
  );
  return created!.request_no;
}

export const trackRequest = (requestNo: number, rawPhone: string) =>
  findByPhone<TrackedRequest>(rawPhone, async (phone) => {
    const [found] = await db().query<TrackedRequest>(
      `select request_no::int as request_no, garment, fabric, color, status,
              needed_by::text as needed_by,
              -- A price still being worked out is not shown.
              case when status in ('new', 'cancelled') then null else quoted_price end as price
       from public.custom_requests where request_no = $1 and phone = $2`,
      [requestNo, phone],
    );
    return found;
  });

export async function listRequests(): Promise<CustomRequest[]> {
  const rows = await db().query<{ row: CustomRequest }>(
    "select to_jsonb(r) as row from public.custom_requests r order by created_at desc, id",
  );
  return rows.map((r) => r.row);
}

const editable = [
  "status",
  "quoted_price",
  "admin_note",
  "garment",
  "fabric",
  "color",
  "measurements",
  "needed_by",
] as const;

export async function updateRequest(id: string, changes: RequestChanges) {
  if ((changes.quoted_price ?? 0) > MAX_PRICE) fail("That price is too high.");
  // Only names from the list above ever become part of the SQL.
  const columns = editable.filter((column) => changes[column] !== undefined);
  if (!columns.length) return;
  const assignments = columns.map((column, i) =>
    column === "measurements" ? `${column} = $${i + 2}::text::jsonb` : `${column} = $${i + 2}`,
  );
  const values = columns.map((column) =>
    column === "measurements" ? JSON.stringify(changes[column]) : changes[column],
  );
  try {
    await changeOne(
      `update public.custom_requests set ${assignments.join(", ")} where id = $1`,
      [id, ...values],
      "That request no longer exists.",
    );
  } catch (error) {
    // 23514 = a database rule was broken: work cannot start without a price
    if (dbCode(error) === "23514") fail("Please enter the price first.");
    throw error;
  }
}

export const removeRequest = (id: string) =>
  changeOne(
    "delete from public.custom_requests where id = $1 and status = 'cancelled'",
    [id],
    "Only a cancelled request can be deleted.",
  );

export async function photoLink(path: string, adminToken: string) {
  const [found] = await db().query(
    "select 1 from public.custom_requests where reference_path = $1",
    [path],
  );
  if (!found) fail("That photo no longer exists.");
  return referencePhotoLink(path, adminToken);
}
