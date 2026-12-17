import { body, route } from "@/server/http";
import { trackRequest } from "@/server/requests";
import { tracking } from "@/server/schemas";

export const POST = route(async (request) => {
  const { number, phone } = await body(request, tracking);
  return trackRequest(number, phone);
});
