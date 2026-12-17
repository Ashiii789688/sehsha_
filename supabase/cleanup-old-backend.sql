-- For a database set up for the EARLIER version of SEHSHA, where the website talked to
-- Supabase directly. Run it in Supabase > SQL Editor only AFTER the Next.js site is live:
-- the earlier website stops working the moment this runs.
--
-- It removes the old functions and access rules. No table or row is touched.

drop function if exists public.place_order(jsonb, jsonb, integer, text);
drop function if exists public.set_order_status(uuid, text);
drop function if exists public.save_order(uuid, integer, jsonb, jsonb, integer, text);
drop function if exists public.put_back_stock(uuid);
drop function if exists public.add_to_look(jsonb, text, integer);
drop function if exists public.look_total(jsonb);
drop function if exists public.track_order(bigint, text);
drop function if exists public.track_request(bigint, text);
drop function if exists public.track_query(bigint, text);
drop function if exists public.reply_to_query(bigint, text, text);
drop function if exists public.too_many_tries(text);
drop function if exists public.wrong_try(text);
drop function if exists public.submit_custom_request(jsonb);
drop function if exists public.ask_query(jsonb);
drop function if exists public.message_customer(jsonb);
drop function if exists public.reply_as_shop(uuid, text);
drop function if exists public.query_message(text, text);
drop function if exists public.save_stock(text, jsonb, jsonb, jsonb);
drop function if exists public.renamed_stock(jsonb, jsonb);
drop function if exists public.save_content(jsonb);
drop function if exists public.shop_stats();
drop function if exists public.subscribe(text);
drop function if exists public.normal_phone(text);

drop policy if exists "own admin row" on public.admins;
drop policy if exists "anyone reads products" on public.products;
drop policy if exists "admins manage products" on public.products;
drop policy if exists "anyone reads categories" on public.categories;
drop policy if exists "admins manage categories" on public.categories;
drop policy if exists "anyone reads settings" on public.settings;
drop policy if exists "admins change settings" on public.settings;
drop policy if exists "admins read orders" on public.orders;
drop policy if exists "admins change orders" on public.orders;
drop policy if exists "admins delete orders" on public.orders;
drop policy if exists "admins read order items" on public.order_items;
drop policy if exists "admins read requests" on public.custom_requests;
drop policy if exists "admins change requests" on public.custom_requests;
drop policy if exists "admins delete requests" on public.custom_requests;
drop policy if exists "admins read queries" on public.customer_queries;
drop policy if exists "admins change queries" on public.customer_queries;
drop policy if exists "admins delete queries" on public.customer_queries;
drop policy if exists "admins manage subscribers" on public.subscribers;

revoke all on public.admins, public.categories, public.settings, public.products, public.orders,
  public.order_items, public.custom_requests, public.customer_queries, public.lookup_failures,
  public.subscribers from anon, authenticated;
revoke execute on function public.new_query_no() from public, anon, authenticated;
