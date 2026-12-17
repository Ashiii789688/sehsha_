import { body, route } from "@/server/http";
import { trackQuery } from "@/server/queries";
import { tracking } from "@/server/schemas";

export const POST = route(async (request) => {
  const { number, phone } = await body(request, tracking);
  return trackQuery(number, phone);
});
