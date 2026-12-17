import { body, adminRoute, type IdParams } from "@/server/http";
import { replyAsShop } from "@/server/queries";
import { shopReply } from "@/server/schemas";

export const POST = adminRoute<IdParams>(async (request, { params }) => {
  const { text } = await body(request, shopReply);
  await replyAsShop((await params).id, text);
});
