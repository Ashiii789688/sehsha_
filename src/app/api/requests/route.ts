import { bodyWithPhoto, route } from "@/server/http";
import { submitRequest } from "@/server/requests";
import { stitching } from "@/server/schemas";

export const POST = route(async (request) => {
  const { data, photo } = await bodyWithPhoto(request, stitching);
  return submitRequest(data, photo);
});
