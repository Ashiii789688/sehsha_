import { bodyWithPhoto, adminRoute } from "@/server/http";
import { saveProduct } from "@/server/products";
import { product } from "@/server/schemas";

export const POST = adminRoute(async (request, _context, admin) => {
  const { data, photo } = await bodyWithPhoto(request, product);
  await saveProduct(null, { ...data, photo, adminToken: admin.token });
});
