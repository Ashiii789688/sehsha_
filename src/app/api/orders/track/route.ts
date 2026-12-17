import { body, route } from "@/server/http";
import { trackOrder } from "@/server/orders";
import { tracking } from "@/server/schemas";

export const POST = route(async (request) => {
  const { number, phone } = await body(request, tracking);
  return trackOrder(number, phone);
});
