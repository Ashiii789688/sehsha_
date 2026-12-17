import { bodyWithPhoto, adminRoute, type IdParams } from "@/server/http";
import { removeProduct, saveProduct } from "@/server/products";
import { product } from "@/server/schemas";

export const PUT = adminRoute<IdParams>(async (request, { params }, admin) => {
  const { data, photo } = await bodyWithPhoto(request, product);
  await saveProduct((await params).id, { ...data, photo, adminToken: admin.token });
});

export const DELETE = adminRoute<IdParams>(async (_request, { params }) => {
  await removeProduct((await params).id);
});
