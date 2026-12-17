import { adminRoute } from "@/server/http";
import { photoLink } from "@/server/requests";

export const GET = adminRoute(async (request, _context, admin) => {
  const path = new URL(request.url).searchParams.get("path") ?? "";
  return photoLink(path, admin.token);
});
