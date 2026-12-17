import { body, route } from "@/server/http";
import { replyToQuery } from "@/server/queries";
import { reply } from "@/server/schemas";

export const POST = route(async (request) => {
  const { number, phone, text } = await body(request, reply);
  await replyToQuery(number, phone, text);
});
