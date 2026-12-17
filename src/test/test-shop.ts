// A real PostgreSQL that lives in memory (pglite), set up with supabase/schema.sql, so the
// tests run the same server code and SQL as the live site.
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import path from "node:path";

import { getCatalog } from "@/server/catalog";
import { setTestDb, type Db } from "@/server/db";
import * as orders from "@/server/orders";
import { saveProduct } from "@/server/products";
import * as queries from "@/server/queries";
import * as requests from "@/server/requests";
import * as setup from "@/server/shop-setup";
import { getStats } from "@/server/stats";
import * as subscribers from "@/server/subscribers";
import type { Api } from "@/shared/api/types";

// The parts of Supabase that schema.sql expects to find.
const standIns = `
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as 'select null::uuid';
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text);
`;

const sampleRows = `
  insert into public.custom_requests
    (customer_name, phone, city, garment, fabric, color, measurements)
  values ('Sample Customer', '03000000000', 'Multan', 'Abaya', 'Premium Nida', 'Deep olive',
          '{"length": 54, "bust": 36, "shoulder": 15, "sleeve": 23}');
`;

const schema = readFileSync(path.resolve("supabase/schema.sql"), "utf8");
let database: PGlite | undefined;

function adapter(pg: PGlite): Db {
  const run = (runner: PGlite | Transaction): Db["query"] => {
    return async <Row>(sql: string, values: unknown[] = []) =>
      (await runner.query<Row>(sql, values)).rows;
  };
  return {
    query: run(pg),
    transaction: <T>(work: (tx: Db) => Promise<T>) =>
      pg.transaction((t) => {
        const tx: Db = { query: run(t), transaction: (inner) => inner(tx) };
        return work(tx);
      }) as Promise<T>,
  };
}

/** Starts each test from the same shop. */
export async function freshShop() {
  if (!database) {
    database = new PGlite();
    await database.exec(standIns);
    await database.exec(schema);
  } else {
    await database.exec(`truncate public.admins, public.order_items, public.orders,
      public.products, public.categories, public.settings, public.custom_requests,
      public.customer_queries, public.lookup_failures, public.subscribers
      restart identity cascade`);
  }
  await database.exec(schema); // also checks that the script is safe to run twice
  await database.exec(sampleRows);
  setTestDb(adapter(database));
}

const save: Api["saveProduct"] = (id, values, photo, openedStock, renames = []) =>
  saveProduct(id, { values, photo, openedStock, renames, adminToken: "" });

/** The server functions under the names the screens use. */
export const shop = {
  fetchCatalog: getCatalog,
  placeOrder: orders.placeOrder,
  trackOrder: orders.trackOrder,
  listOrders: orders.listOrders,
  setOrderStatus: orders.setOrderStatus,
  updateOrder: orders.updateOrder,
  saveOrder: orders.saveOrder,
  removeOrder: orders.removeOrder,
  submitCustomRequest: requests.submitRequest,
  trackRequest: requests.trackRequest,
  listRequests: requests.listRequests,
  updateRequest: requests.updateRequest,
  askQuery: queries.askQuery,
  trackQuery: queries.trackQuery,
  replyToQuery: queries.replyToQuery,
  listQueries: queries.listQueries,
  replyAsShop: queries.replyAsShop,
  saveCategory: setup.saveCategory,
  removeCategory: setup.removeCategory,
  saveSettings: setup.saveSettings,
  saveContent: setup.saveContent,
  subscribe: subscribers.subscribe,
  listSubscribers: subscribers.listSubscribers,
  getStats,
  saveProduct: save,
};
