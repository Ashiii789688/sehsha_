import { adminRoute } from "@/server/http";
import { getStats } from "@/server/stats";

export const GET = adminRoute(async () => {
  return getStats();
});
