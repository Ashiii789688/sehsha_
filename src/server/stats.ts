import type { Stats } from "@/shared/api/types";
import { db } from "./db";

/** The dashboard numbers, added up by the database so no order is left out. */
export async function getStats(): Promise<Stats> {
  const [row] = await db().query<{ row: Stats }>(`
    select jsonb_build_object(
      'orders', (select count(*) from public.orders),
      'pending', (select count(*) from public.orders where status = 'pending'),
      'sales', (select coalesce(sum(total), 0) from public.orders
                where status = 'delivered' and payment_status <> 'refunded')
             + (select coalesce(sum(quoted_price), 0) from public.custom_requests
                where status = 'delivered'),
      'unpaid', (select coalesce(sum(total), 0) from public.orders
                 where status = 'delivered' and payment_status = 'unpaid'),
      'newRequests', (select count(*) from public.custom_requests where status = 'new'),
      'openQueries', (select count(*) from public.customer_queries where status = 'open'),
      'products', (select count(*) from public.products),
      'subscribers', (select count(*) from public.subscribers)) as row`);
  return row!.row;
}
