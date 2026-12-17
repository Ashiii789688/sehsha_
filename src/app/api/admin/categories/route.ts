import { body, adminRoute } from "@/server/http";
import { category } from "@/server/schemas";
import { saveCategory } from "@/server/shop-setup";

export const POST = adminRoute(async (request) => {
  await saveCategory(null, await body(request, category));
});
