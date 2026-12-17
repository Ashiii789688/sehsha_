import { body, adminRoute } from "@/server/http";
import { content } from "@/server/schemas";
import { saveContent } from "@/server/shop-setup";
import type { SiteContent } from "@/shared/data/content";

export const PATCH = adminRoute(async (request) => {
  await saveContent((await body(request, content)) as Partial<SiteContent>);
});
