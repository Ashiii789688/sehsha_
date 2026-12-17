import { body, adminRoute, type IdParams } from "@/server/http";
import { removeQuery, setQueryStatus } from "@/server/queries";
import { queryStatus } from "@/server/schemas";

export const PATCH = adminRoute<IdParams>(async (request, { params }) => {
  const { status } = await body(request, queryStatus);
  await setQueryStatus((await params).id, status);
});

export const DELETE = adminRoute<IdParams>(async (_request, { params }) => {
  await removeQuery((await params).id);
});
