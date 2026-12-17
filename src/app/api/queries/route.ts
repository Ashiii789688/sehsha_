import { body, route } from "@/server/http";
import { askQuery } from "@/server/queries";
import { question } from "@/server/schemas";

export const POST = route(async (request) => askQuery(await body(request, question)));
