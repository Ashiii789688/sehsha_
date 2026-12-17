import { body, adminRoute } from "@/server/http";
import { listOrders, saveOrder } from "@/server/orders";
import { shopOrder } from "@/server/schemas";

export const GET = adminRoute(async () => {
  return listOrders();
});

/** An order the shop writes down itself (WhatsApp, phone, in person). */
export const POST = adminRoute(async (request) => {
  return saveOrder(null, await body(request, shopOrder));
});
