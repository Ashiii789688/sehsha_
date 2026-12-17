import { body, adminRoute } from "@/server/http";
import { listQueries, messageCustomer } from "@/server/queries";
import { question } from "@/server/schemas";

export const GET = adminRoute(async () => {
  return listQueries();
});

export const POST = adminRoute(async (request) => {
  return messageCustomer(await body(request, question));
});
