import { currentUser, isAdmin } from "@/server/auth";
import { route } from "@/server/http";

/** Who is signed in, and whether they are an admin. null when nobody is. */
export const GET = route(async () => {
  const user = await currentUser();
  return user && { email: user.email, admin: await isAdmin(user.id) };
});
