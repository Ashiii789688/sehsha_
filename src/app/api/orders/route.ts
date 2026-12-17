import { body, route } from "@/server/http";
import { placeOrder } from "@/server/orders";
import { checkout } from "@/server/schemas";

export const POST = route(async (request) => {
  const { customer, items, check } = await body(request, checkout);
  return placeOrder(customer, items, check);
});
