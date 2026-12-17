import { body, adminRoute, type IdParams } from "@/server/http";
import { category } from "@/server/schemas";
import { removeCategory, saveCategory } from "@/server/shop-setup";

export const PUT = adminRoute<IdParams>(async (request, { params }) => {
  await saveCategory((await params).id, await body(request, category));
});

export const DELETE = adminRoute<IdParams>(async (_request, { params }) => {
  await removeCategory((await params).id);
});
