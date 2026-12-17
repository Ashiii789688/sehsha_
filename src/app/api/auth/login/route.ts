import { signIn } from "@/server/auth";
import { body, route } from "@/server/http";
import { login } from "@/server/schemas";

export const POST = route(async (request) => {
  const { email, password } = await body(request, login);
  const from = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return signIn(email, password, from);
});
