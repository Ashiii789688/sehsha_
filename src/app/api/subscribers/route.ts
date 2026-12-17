import { body, route } from "@/server/http";
import { email } from "@/server/schemas";
import { subscribe } from "@/server/subscribers";

export const POST = route(async (request) => {
  await subscribe((await body(request, email)).email);
});
