import { adminRoute } from "@/server/http";
import { listRequests } from "@/server/requests";

export const GET = adminRoute(async () => {
  return listRequests();
});
