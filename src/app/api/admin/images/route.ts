import { AppError } from "@/server/errors";
import { adminRoute } from "@/server/http";
import { uploadProductImage } from "@/server/storage";

export const POST = adminRoute(async (request, _context, admin) => {
  const photo = (await request.formData()).get("photo");
  if (!(photo instanceof File)) throw new AppError("Please choose a photo.");
  return uploadProductImage(photo, admin.token);
});
