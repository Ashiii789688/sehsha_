import { body, adminRoute, type IdParams } from "@/server/http";
import { setOrderStatus } from "@/server/orders";
import { orderStatus } from "@/server/schemas";

export const POST = adminRoute<IdParams>(async (request, { params }) => {
  const { status } = await body(request, orderStatus);
  await setOrderStatus((await params).id, status);
});
