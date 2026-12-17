import { body, adminRoute, type IdParams } from "@/server/http";
import { removeRequest, updateRequest } from "@/server/requests";
import { requestChanges } from "@/server/schemas";

export const PATCH = adminRoute<IdParams>(async (request, { params }) => {
  await updateRequest((await params).id, await body(request, requestChanges));
});

export const DELETE = adminRoute<IdParams>(async (_request, { params }) => {
  await removeRequest((await params).id);
});
