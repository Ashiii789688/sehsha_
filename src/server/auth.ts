import { cookies } from "next/headers";
import { db } from "./db";
import { AppError } from "./errors";
import { guardSignIn } from "./guards";
import { supabase } from "./supabase";

// Admin sign-in. Supabase Auth checks the password; the two tokens it returns are kept in
// cookies that the page's scripts cannot read. Who is an admin is the `admins` table.

const ACCESS = "sehsha_access";
const REFRESH = "sehsha_refresh";

export interface SignedIn {
  id: string;
  email: string;
  token: string;
}

interface Session {
  access_token: string;
  refresh_token: string;
  user: { id: string; email?: string };
}

async function remember(session: Session): Promise<SignedIn> {
  const jar = await cookies();
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
  jar.set(ACCESS, session.access_token, options);
  jar.set(REFRESH, session.refresh_token, options);
  return { id: session.user.id, email: session.user.email ?? "", token: session.access_token };
}

async function forget() {
  const jar = await cookies();
  jar.delete(ACCESS);
  jar.delete(REFRESH);
}

/** The signed-in person, or null. An expired sign-in is renewed when possible. */
export async function currentUser(): Promise<SignedIn | null> {
  const jar = await cookies();
  const token = jar.get(ACCESS)?.value;
  const refresh = jar.get(REFRESH)?.value;
  if (!token || !refresh) return null;

  const auth = supabase().auth;
  const { data } = await auth.getUser(token);
  if (data.user) return { id: data.user.id, email: data.user.email ?? "", token };

  const renewed = await auth.refreshSession({ refresh_token: refresh });
  if (renewed.data.session) return remember(renewed.data.session);
  await forget();
  return null;
}

export async function isAdmin(userId: string) {
  const rows = await db().query("select 1 from public.admins where user_id = $1", [userId]);
  return rows.length > 0;
}

/** Every admin route calls this first. */
export async function requireAdmin(): Promise<SignedIn> {
  const user = await currentUser();
  if (!user) throw new AppError("Please sign in again.", 401);
  if (!(await isAdmin(user.id))) throw new AppError("Only an admin can do this.", 403);
  return user;
}

/** `from` is where the request came from; it is used to slow down password guessing. */
export async function signIn(email: string, password: string, from: string) {
  const wrongPassword = await guardSignIn(from, email);
  const { data, error } = await supabase().auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    await wrongPassword();
    throw new AppError(error?.message ?? "Wrong email or password.", 401);
  }
  const user = await remember(data.session);
  return { email: user.email, admin: await isAdmin(user.id) };
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(ACCESS)?.value;
  const refresh = jar.get(REFRESH)?.value;
  if (token && refresh) {
    const auth = supabase().auth;
    await auth.setSession({ access_token: token, refresh_token: refresh });
    await auth.signOut({ scope: "local" });
  }
  await forget();
}
