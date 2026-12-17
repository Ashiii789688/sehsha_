import { body, adminRoute } from "@/server/http";
import { settings } from "@/server/schemas";
import { saveSettings } from "@/server/shop-setup";

export const PUT = adminRoute(async (request) => {
  await saveSettings(await body(request, settings));
});
