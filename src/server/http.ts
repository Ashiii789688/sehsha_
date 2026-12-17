import { z } from "zod";
import { requireAdmin, type SignedIn } from "./auth";
import { AppError, dbCode } from "./errors";

/**
 * Wraps every API route: refuses requests sent from other websites, and turns errors into
 * one kind of answer, { error: "message" }.
 */
export function route<Context = unknown>(
  handler: (request: Request, context: Context) => Promise<unknown>,
) {
  return async (request: Request, context: Context) => {
    try {
      const origin = request.headers.get("origin");
      const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
      if (request.method !== "GET" && origin && new URL(origin).host !== host) {
        throw new AppError("This request is not allowed.", 403);
      }
      const result = await handler(request, context);
      return Response.json(result ?? null, { headers: { "cache-control": "no-store" } });
    } catch (error) {
      if (error instanceof AppError) {
        return Response.json({ error: error.message }, { status: error.status });
      }
      // 22P02 and 22003: the database was sent a broken id or a number that is too large.
      if (["22P02", "22003"].includes(dbCode(error) ?? "")) {
        return Response.json({ error: "Please check the form." }, { status: 400 });
      }
      console.error(error);
      return Response.json({ error: "Something went wrong." }, { status: 500 });
    }
  };
}

/** A route only an admin may use. The check runs before anything else, so it cannot be forgotten. */
export function adminRoute<Context = unknown>(
  handler: (request: Request, context: Context, admin: SignedIn) => Promise<unknown>,
) {
  return route<Context>(async (request, context) =>
    handler(request, context, await requireAdmin()),
  );
}

/** The `[id]` part of an address. */
export type IdParams = { params: Promise<{ id: string }> };

// A field the browser did not send is absent, never "undefined", which this type says.
type Sent<T> = T extends (infer Item)[]
  ? Sent<Item>[]
  : T extends object
    ? { [Key in keyof T]: Sent<Exclude<T[Key], undefined>> }
    : T;

/** Checks data from the browser against its expected shape before it is used. */
export function check<T>(schema: z.ZodType<T>, data: unknown): Sent<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new AppError(result.error.issues[0]?.message ?? "Please check the form.");
  }
  return result.data as Sent<T>;
}

export async function body<T>(request: Request, schema: z.ZodType<T>) {
  const data: unknown = await request.json().catch(() => {
    throw new AppError("Please check the form.");
  });
  return check(schema, data);
}

/** A form with a photo: the fields are JSON in "data", the file is in "photo". */
export async function bodyWithPhoto<T>(request: Request, schema: z.ZodType<T>) {
  const form = await request.formData().catch(() => {
    throw new AppError("Please check the form.");
  });
  let data: unknown;
  try {
    data = JSON.parse(String(form.get("data")));
  } catch {
    throw new AppError("Please check the form.");
  }
  const photo = form.get("photo");
  return { data: check(schema, data), photo: photo instanceof File && photo.size ? photo : null };
}
