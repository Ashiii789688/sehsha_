import { body, adminRoute, type IdParams } from "@/server/http";
import { removeOrder, saveOrder, updateOrder } from "@/server/orders";
import { changedOrder, orderChanges } from "@/server/schemas";

export const PUT = adminRoute<IdParams>(async (request, { params }) => {
  const { revision, order } = await body(request, changedOrder);
  return saveOrder({ id: (await params).id, revision }, order);
});

export const PATCH = adminRoute<IdParams>(async (request, { params }) => {
  await updateOrder((await params).id, await body(request, orderChanges));
});

export const DELETE = adminRoute<IdParams>(async (_request, { params }) => {
  await removeOrder((await params).id);
});
