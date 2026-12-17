import { adminRoute } from "@/server/http";
import { listSubscribers, removeSubscriber } from "@/server/subscribers";

export const GET = adminRoute(async () => {
  return listSubscribers();
});

export const DELETE = adminRoute(async (request) => {
  await removeSubscriber(new URL(request.url).searchParams.get("email") ?? "");
});
