-- SEHSHA database. Paste the whole file into Supabase > SQL Editor and run it.
-- It is safe to run more than once.

-- Tables ---------------------------------------------------------------------

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- One spelling for every phone number. Same rules as src/shared/lib/phone.ts.
create or replace function public.normal_phone(raw text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  -- Urdu and Arabic keyboards type their own digits.
  v text := regexp_replace(
    translate(coalesce(raw, ''), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'),
    '[^0-9+]', '', 'g');
begin
  if v like '00%' then v := '+' || substr(v, 3); end if;
  if v like '+%' and v not like '+92%' then
    return case when v ~ '^\+[1-9][0-9]{9,13}$' then v else '' end;
  end if;
  v := regexp_replace(regexp_replace(regexp_replace(v, '[^0-9]', '', 'g'), '^92', ''), '^0', '');
  return case when v ~ '^3[0-9]{9}$' then '0' || v else '' end;
end
$$;

create table if not exists public.categories (
  id        text primary key default gen_random_uuid()::text,
  name      text not null check (char_length(name) between 1 and 60),
  parent_id text references public.categories (id),
  slot      text check (slot in ('outfit', 'top', 'bottom', 'bag', 'jewellery', 'extra')),
  sort      integer not null default 0
);
create unique index if not exists categories_name_idx
  on public.categories (lower(name), coalesce(parent_id, ''));

create table if not exists public.settings (
  id              integer primary key default 1 check (id = 1),
  delivery_charge integer not null default 250 check (delivery_charge >= 0),
  look_discount   integer not null default 10 check (look_discount between 0 and 90)
);
-- The shop's words and picture addresses, edited under "Site Content" in the admin panel.
alter table public.settings add column if not exists content jsonb not null default '{}';

create table if not exists public.products (
  id          text primary key default gen_random_uuid()::text,
  name        text not null check (char_length(name) between 1 and 120),
  category_id text not null references public.categories (id),
  price       integer not null check (price > 0),
  old_price   integer check (old_price > 0),
  badge       text check (badge in ('New', 'Sale')),
  colors      jsonb not null default '[]',
  sizes       text[] not null default '{XS,S,M,L,XL}',
  fabric      text,
  image_url   text not null,
  description text not null default '',
  in_stock    boolean not null default true,
  stock       jsonb, -- pieces left per "size|color"; null = not counted
  created_at  timestamptz not null default now()
);

-- Sensible prices, and no size or colour listed twice (same as src/shared/lib/product-rules.ts).
create or replace function public.no_repeats(list text[]) returns boolean
language sql immutable set search_path = '' as $$
  select count(*) = count(distinct lower(v)) from unnest(list) as v
$$;
create or replace function public.color_names(colors jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(c ->> 'name'), '{}') from jsonb_array_elements(colors) as c
$$;
alter table public.products drop constraint if exists products_sensible;
alter table public.products add constraint products_sensible check (
  price <= 1000000
  and (old_price is null or (old_price > price and old_price <= 1000000))
  and public.no_repeats(sizes)
  and public.no_repeats(public.color_names(colors)));
alter table public.settings drop constraint if exists settings_sensible;
alter table public.settings add constraint settings_sensible check (delivery_charge <= 100000);

create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  order_no      bigint generated always as identity (start with 1001),
  customer_name text not null,
  phone         text not null,
  city          text not null,
  address       text not null,
  notes         text not null default '',
  subtotal      integer not null default 0,
  discount      integer not null default 0,
  delivery      integer not null default 0,
  total         integer not null default 0,
  status        text not null default 'pending'
                check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'received', 'refunded')),
  courier       text not null default '',
  tracking      text not null default '',
  admin_note    text not null default '',
  history       jsonb not null default jsonb_build_array(jsonb_build_object('status', 'pending', 'at', now())),
  created_at    timestamptz not null default now()
);

create table if not exists public.order_items (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references public.orders (id) on delete cascade,
  product_id text references public.products (id) on delete set null,
  name       text not null,
  price      integer not null,
  size       text not null default '',
  color      text not null default '',
  quantity   integer not null check (quantity between 1 and 10)
);

-- Raised each time the shop changes an order, so two people cannot overwrite each other.
alter table public.orders add column if not exists revision integer not null default 0;
-- Visitors can order 10 of one thing (place_order); the shop can write down a bigger order.
alter table public.order_items drop constraint if exists order_items_quantity_check;
alter table public.order_items add constraint order_items_quantity_check check (quantity between 1 and 100);

-- A checkout sent twice (a retry on a weak connection) carries the same reference.
alter table public.orders add column if not exists client_ref text;
create unique index if not exists orders_client_ref_idx
  on public.orders (phone, client_ref) where client_ref is not null;

create table if not exists public.custom_requests (
  id             uuid primary key default gen_random_uuid(),
  request_no     bigint generated always as identity (start with 501),
  customer_name  text not null,
  phone          text not null,
  city           text not null,
  garment        text not null check (garment in ('Abaya', 'Dress')),
  fabric         text not null,
  color          text not null,
  measurements   jsonb not null,
  notes          text not null default '',
  needed_by      date,
  reference_path text,
  status         text not null default 'new'
                 check (status in ('new', 'quoted', 'confirmed', 'stitching', 'delivered', 'cancelled')),
  quoted_price   integer check (quoted_price > 0),
  admin_note     text not null default '',
  created_at     timestamptz not null default now(),
  constraint price_before_work check (status in ('new', 'cancelled') or quoted_price is not null)
);

alter table public.custom_requests drop constraint if exists quote_sensible;
alter table public.custom_requests add constraint quote_sensible check (quoted_price <= 1000000);

-- Question numbers are random, so nobody can guess another customer's.
create or replace function public.new_query_no() returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_no bigint;
begin
  loop
    v_no := 100000 + (('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int % 900000);
    exit when not exists (select 1 from public.customer_queries q where q.query_no = v_no);
  end loop;
  return v_no;
end
$$;

-- A conversation between one customer and the shop.
create table if not exists public.customer_queries (
  id            uuid primary key default gen_random_uuid(),
  query_no      bigint not null unique default public.new_query_no(),
  customer_name text not null,
  phone         text not null,
  about         text not null default '',
  messages      jsonb not null default '[]',
  status        text not null default 'open' check (status in ('open', 'answered', 'closed')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Wrong guesses at an order or question number, to stop someone trying them all.
create table if not exists public.lookup_failures (
  phone text not null,
  at    timestamptz not null default now()
);

create table if not exists public.subscribers (
  email      text primary key,
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists order_items_product_id_idx on public.order_items (product_id);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists lookup_failures_idx on public.lookup_failures (phone, at);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_phone_idx on public.orders (phone, created_at);
create index if not exists custom_requests_phone_idx on public.custom_requests (phone, created_at);
create index if not exists customer_queries_phone_idx on public.customer_queries (phone, created_at);

-- Who is an admin? -----------------------------------------------------------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- Access rules ---------------------------------------------------------------
-- The website talks to the database with a public key, so these rules are what
-- protect the data. Visitors can read products. Only admins can read orders,
-- requests, questions and subscribers. Visitors add data, and read back their own
-- order or conversation, only through the functions below.

alter table public.admins          enable row level security;
alter table public.categories      enable row level security;
alter table public.settings        enable row level security;
alter table public.products        enable row level security;
alter table public.orders          enable row level security;
alter table public.order_items     enable row level security;
alter table public.custom_requests enable row level security;
alter table public.subscribers     enable row level security;
alter table public.customer_queries enable row level security;
alter table public.lookup_failures enable row level security;

revoke all on public.categories, public.settings, public.admins, public.products, public.orders, public.order_items,
  public.custom_requests, public.customer_queries, public.subscribers, public.lookup_failures
  from anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.products, public.categories, public.settings to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant update on public.settings to authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.admins, public.order_items to authenticated;
grant select on public.orders to authenticated;
-- Status changes only through set_order_status, so stock and history stay correct.
grant update (payment_status, courier, tracking, admin_note) on public.orders to authenticated;
grant select, update, delete on public.custom_requests to authenticated;
grant select, delete on public.subscribers to authenticated;
-- Messages are only added by the functions below, so they cannot be rewritten.
grant select on public.customer_queries to authenticated;
grant update (status) on public.customer_queries to authenticated;
grant delete on public.orders, public.customer_queries to authenticated;

drop policy if exists "own admin row" on public.admins;
create policy "own admin row" on public.admins
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "anyone reads products" on public.products;
create policy "anyone reads products" on public.products
  for select to anon, authenticated using (true);

drop policy if exists "anyone reads categories" on public.categories;
create policy "anyone reads categories" on public.categories
  for select to anon, authenticated using (true);

drop policy if exists "admins manage categories" on public.categories;
create policy "admins manage categories" on public.categories
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "anyone reads settings" on public.settings;
create policy "anyone reads settings" on public.settings
  for select to anon, authenticated using (true);

drop policy if exists "admins change settings" on public.settings;
create policy "admins change settings" on public.settings
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "admins manage products" on public.products;
create policy "admins manage products" on public.products
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "admins manage orders" on public.orders;
drop policy if exists "admins read orders" on public.orders;
create policy "admins read orders" on public.orders
  for select to authenticated using ((select public.is_admin()));
drop policy if exists "admins change orders" on public.orders;
create policy "admins change orders" on public.orders
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
-- Only cancelled ones can be deleted, so real business is never lost by a slip.
drop policy if exists "admins delete orders" on public.orders;
create policy "admins delete orders" on public.orders
  for delete to authenticated using ((select public.is_admin()) and status = 'cancelled');

drop policy if exists "admins read order items" on public.order_items;
create policy "admins read order items" on public.order_items
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "admins manage requests" on public.custom_requests;
drop policy if exists "admins read requests" on public.custom_requests;
create policy "admins read requests" on public.custom_requests
  for select to authenticated using ((select public.is_admin()));
drop policy if exists "admins change requests" on public.custom_requests;
create policy "admins change requests" on public.custom_requests
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
-- Only cancelled ones can be deleted, so real business is never lost by a slip.
drop policy if exists "admins delete requests" on public.custom_requests;
create policy "admins delete requests" on public.custom_requests
  for delete to authenticated using ((select public.is_admin()) and status = 'cancelled');

drop policy if exists "admins manage queries" on public.customer_queries;
drop policy if exists "admins read queries" on public.customer_queries;
create policy "admins read queries" on public.customer_queries
  for select to authenticated using ((select public.is_admin()));
drop policy if exists "admins change queries" on public.customer_queries;
create policy "admins change queries" on public.customer_queries
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
-- Only closed ones can be deleted, so real business is never lost by a slip.
drop policy if exists "admins delete queries" on public.customer_queries;
create policy "admins delete queries" on public.customer_queries
  for delete to authenticated using ((select public.is_admin()) and status = 'closed');

drop policy if exists "admins manage subscribers" on public.subscribers;
create policy "admins manage subscribers" on public.subscribers
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Shared by the order functions ----------------------------------------------

-- What the discount applies to: the dearest piece of each kind, if they make a look (with
-- either a full outfit or a top and bottom). Same rules as src/shared/lib/pricing.ts.
create or replace function public.look_total(dearest jsonb) returns integer
language sql immutable set search_path = '' as $$
  select coalesce(max(look.total), 0)::integer
  from (
    select sum((dearest ->> slot)::integer) as total
    from (values (1, array['outfit', 'bag', 'jewellery', 'extra']),
                 (2, array['top', 'bottom', 'bag', 'jewellery', 'extra'])) as looks (id, slots),
         unnest(looks.slots) as slot
    where dearest ? slot
    group by looks.id
    having count(*) >= 3
  ) as look
$$;

-- Notes one item's price under its place in a look.
create or replace function public.add_to_look(dearest jsonb, category text, price integer)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_slot text;
begin
  select coalesce(c.slot, parent.slot) into v_slot
  from public.categories c
  left join public.categories parent on parent.id = c.parent_id
  where c.id = category;
  if v_slot is null then return dearest; end if;
  return jsonb_set(dearest, array[v_slot],
    to_jsonb(greatest(coalesce((dearest ->> v_slot)::integer, 0), price)));
end
$$;

-- Returns an order's pieces to stock. A size or colour the product no longer has is left out.
create or replace function public.put_back_stock(order_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_item record;
  v_key  text;
begin
  for v_item in
    select i.product_id, i.size, i.color, i.quantity
    from public.order_items i where i.order_id = put_back_stock.order_id
  loop
    v_key := v_item.size || '|' || v_item.color;
    update public.products p
    set stock = jsonb_set(p.stock, array[v_key],
                          to_jsonb(coalesce((p.stock ->> v_key)::integer, 0) + v_item.quantity))
    where p.id = v_item.product_id and p.stock is not null
      and case when cardinality(p.sizes) > 0 then v_item.size = any (p.sizes) else v_item.size = '' end
      and case when jsonb_array_length(p.colors) > 0
               then v_item.color = any (public.color_names(p.colors)) else v_item.color = '' end;
  end loop;
end
$$;
revoke execute on function public.put_back_stock(uuid) from public, anon, authenticated;

-- Placing an order -----------------------------------------------------------
-- Prices come from the products table, never from the visitor's browser.
-- The limits are the same numbers as src/shared/lib/limits.ts.

drop function if exists public.place_order(jsonb, jsonb);
create or replace function public.place_order(
  customer jsonb, items jsonb, expected_total integer default null, client_ref text default null
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_name     text := trim(coalesce(customer ->> 'name', ''));
  v_phone    text := public.normal_phone(customer ->> 'phone');
  v_city     text := trim(coalesce(customer ->> 'city', ''));
  v_address  text := trim(coalesce(customer ->> 'address', ''));
  v_notes    text := left(trim(coalesce(customer ->> 'notes', '')), 500);
  v_ref      text := nullif(left(coalesce(place_order.client_ref, ''), 64), '');
  v_order    uuid;
  v_no       bigint;
  v_total    integer := 0;
  v_dearest  jsonb := '{}';
  v_key      text;
  v_left     integer;
  v_delivery integer;
  v_percent  integer;
  v_look     integer;
  v_discount integer;
  v_item     record;
  v_product  public.products%rowtype;
begin
  if char_length(v_name) not between 2 and 80 then raise exception 'Please enter your name.'; end if;
  if v_phone = '' then raise exception 'Please enter a mobile number like 03XX XXXXXXX.'; end if;
  if char_length(v_city) not between 2 and 60 then raise exception 'Please enter your city.'; end if;
  if char_length(v_address) not between 8 and 300 then raise exception 'Please enter your full address.'; end if;

  if v_ref is not null then
    select o.order_no into v_no from public.orders o
    where o.phone = v_phone and o.client_ref = v_ref;
    if found then return v_no; end if;
  end if;

  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 30 then
    raise exception 'Your cart is empty or too large.';
  end if;
  if exists (select 1 from jsonb_array_elements(items) e
             where jsonb_typeof(e) is distinct from 'object'
                or coalesce(e ->> 'quantity', '') !~ '^[1-9][0-9]?$') then
    raise exception 'Quantity must be between 1 and 10.';
  end if;
  if (select sum((e ->> 'quantity')::integer) from jsonb_array_elements(items) e) > 20 then
    raise exception 'An order can hold up to 20 pieces. For more, please ask us.';
  end if;

  -- Spam guards.
  if (select count(*) from public.orders o where o.phone = v_phone and o.status = 'pending') >= 3 then
    raise exception 'You already have 3 orders waiting. We will confirm them by phone first.';
  end if;
  if (select count(*) from public.orders o
      where o.phone = v_phone and o.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many orders from this number. Please try again later.';
  end if;

  insert into public.orders (customer_name, phone, city, address, notes, client_ref)
  values (v_name, v_phone, v_city, v_address, v_notes, v_ref)
  returning id, order_no into v_order, v_no;

  -- Repeated lines are added up. Locking products in one order prevents two carts
  -- from blocking each other.
  for v_item in
    select e ->> 'productId' as product_id, coalesce(e ->> 'size', '') as size,
           coalesce(e ->> 'color', '') as color, sum((e ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(items) e
    group by 1, 2, 3 order by 1, 2, 3
  loop
    -- "for update" stops two customers buying the last piece at the same moment.
    select * into v_product from public.products p where p.id = v_item.product_id for update;
    if not found or not v_product.in_stock then
      raise exception 'An item in your cart is no longer available.';
    end if;

    if v_item.quantity > 10 then raise exception 'Quantity must be between 1 and 10.'; end if;
    if (cardinality(v_product.sizes) > 0 and not (v_item.size = any (v_product.sizes)))
       or (cardinality(v_product.sizes) = 0 and v_item.size <> '')
       or (jsonb_array_length(v_product.colors) > 0 and not exists (
             select 1 from jsonb_array_elements(v_product.colors) c where c ->> 'name' = v_item.color))
       or (jsonb_array_length(v_product.colors) = 0 and v_item.color <> '') then
      raise exception 'Please choose the size and colour of % again.', v_product.name;
    end if;

    if v_product.stock is not null then
      v_key  := v_item.size || '|' || v_item.color;
      v_left := coalesce((v_product.stock ->> v_key)::integer, 0);
      if v_item.quantity > v_left then
        raise exception 'Only % of % left in that size and colour.', v_left, v_product.name;
      end if;
      update public.products set stock = jsonb_set(stock, array[v_key], to_jsonb(v_left - v_item.quantity))
      where id = v_product.id;
    end if;

    v_dearest := public.add_to_look(v_dearest, v_product.category_id, v_product.price);

    insert into public.order_items (order_id, product_id, name, price, size, color, quantity)
    values (v_order, v_product.id, v_product.name, v_product.price,
            v_item.size, v_item.color, v_item.quantity);
    v_total := v_total + v_product.price * v_item.quantity;
  end loop;

  v_look := public.look_total(v_dearest);

  select s.delivery_charge, s.look_discount into v_delivery, v_percent
  from public.settings s where s.id = 1;
  v_discount := round(v_look * coalesce(v_percent, 0) / 100.0);
  v_delivery := coalesce(v_delivery, 0);
  if expected_total is not null and expected_total <> v_total - v_discount + v_delivery then
    raise exception 'The price or delivery charge changed while you were shopping. Please check the new total and try again.';
  end if;

  update public.orders
  set subtotal = v_total, discount = v_discount, delivery = v_delivery,
      total = v_total - v_discount + v_delivery
  where id = v_order;
  return v_no;
end
$$;

-- Changing an order's status --------------------------------------------------

create or replace function public.set_order_status(order_id uuid, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_old text;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  select o.status into v_old from public.orders o where o.id = set_order_status.order_id for update;
  if not coalesce(
       (v_old = 'pending'   and new_status in ('confirmed', 'cancelled'))
    or (v_old = 'confirmed' and new_status in ('shipped', 'cancelled'))
    or (v_old = 'shipped'   and new_status in ('delivered', 'returned'))
    or (v_old = 'delivered' and new_status = 'returned'), false) then
    raise exception 'That status change is not allowed.';
  end if;

  update public.orders o
  set status = new_status,
      history = o.history || jsonb_build_object('status', new_status, 'at', now())
  where o.id = set_order_status.order_id;

  -- Cancelled and returned orders put their pieces back.
  if new_status in ('cancelled', 'returned') then
    perform public.put_back_stock(set_order_status.order_id);
  end if;
end
$$;

-- Orders the shop takes or changes itself -------------------------------------

-- `target` null writes down a new order (WhatsApp, phone, in person); otherwise it changes an
-- order that has not been sent yet. An item with an "itemId" is one already on the order: it
-- keeps the price it was ordered at.
create or replace function public.save_order(
  target uuid, revision integer, customer jsonb, items jsonb, delivery integer,
  client_ref text default null
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_name    text := trim(coalesce(customer ->> 'name', ''));
  v_phone   text := public.normal_phone(customer ->> 'phone');
  v_city    text := trim(coalesce(customer ->> 'city', ''));
  v_address text := trim(coalesce(customer ->> 'address', ''));
  v_notes   text := left(trim(coalesce(customer ->> 'notes', '')), 500);
  v_ref     text := nullif(left(coalesce(save_order.client_ref, ''), 64), '');
  v_order   public.orders%rowtype;
  v_old     jsonb := '{}'; -- the items as they were, by id
  v_was     jsonb;
  v_line    record;
  v_product public.products%rowtype;
  v_found   boolean;
  v_valid   boolean;
  v_kept    boolean;
  v_same    boolean := false;
  v_name_of text;
  v_price   integer;
  v_key     text;
  v_left    integer;
  v_total   integer := 0;
  v_dearest jsonb := '{}';
  v_percent integer;
  v_discount integer;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  if char_length(v_name) not between 2 and 80 then raise exception 'Please enter the customer''s name.'; end if;
  if v_phone = '' then raise exception 'Please enter a mobile number like 03XX XXXXXXX.'; end if;
  if char_length(v_city) not between 2 and 60 then raise exception 'Please enter the city.'; end if;
  if char_length(v_address) not between 8 and 300 then raise exception 'Please enter the full address.'; end if;
  if delivery is null or delivery not between 0 and 100000 then
    raise exception 'Please check the delivery charge.';
  end if;
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 30 then
    raise exception 'Please add between 1 and 30 items.';
  end if;
  if exists (select 1 from jsonb_array_elements(items) e
             where coalesce(e ->> 'quantity', '') !~ '^[1-9][0-9]{0,2}$'
                or (e ->> 'quantity')::integer > 100) then
    raise exception 'Quantity must be between 1 and 100.';
  end if;
  if (select count(e ->> 'itemId') <> count(distinct e ->> 'itemId')
      from jsonb_array_elements(items) e) then
    raise exception 'Please open the order again.';
  end if;

  if target is null then
    -- The same form sent twice (a retry on a weak connection) is one order.
    if v_ref is not null then
      select o.order_no into v_order.order_no from public.orders o
      where o.phone = v_phone and o.client_ref = v_ref;
      if found then return v_order.order_no; end if;
    end if;
    insert into public.orders (customer_name, phone, city, address, notes, status, history, client_ref)
    values (v_name, v_phone, v_city, v_address, v_notes, 'confirmed',
            jsonb_build_array(jsonb_build_object('status', 'confirmed', 'at', now())), v_ref)
    returning * into v_order;
  else
    select * into v_order from public.orders o where o.id = target for update;
    if not found then raise exception 'That order no longer exists.'; end if;
    if v_order.status not in ('pending', 'confirmed') then
      raise exception 'An order can only be changed before it is sent.';
    end if;
    if v_order.revision is distinct from save_order.revision then
      raise exception 'Someone else changed this order. Please open it again.';
    end if;
    select coalesce(jsonb_object_agg(i.id, to_jsonb(i)), '{}') into v_old
    from public.order_items i where i.order_id = target;

    -- Nothing about the items changed: leave prices, discount and stock alone.
    v_same := jsonb_array_length(items) = (select count(*) from jsonb_object_keys(v_old))
      and not exists (
        select 1 from jsonb_array_elements(items) e
        where not coalesce(
          (v_old -> (e ->> 'itemId') ->> 'size') = coalesce(e ->> 'size', '')
          and (v_old -> (e ->> 'itemId') ->> 'color') = coalesce(e ->> 'color', '')
          and (v_old -> (e ->> 'itemId') ->> 'quantity') = (e ->> 'quantity'), false));
  end if;

  if v_same then
    v_total := v_order.subtotal;
    v_discount := v_order.discount;
  else
    -- Lock the products in one order, so two changes cannot block each other.
    perform 1 from public.products p
    where p.id in (select e ->> 'productId' from jsonb_array_elements(items) e)
       or p.id in (select i.product_id from public.order_items i where i.order_id = v_order.id)
    order by p.id for update;
    perform public.put_back_stock(v_order.id);
    delete from public.order_items i where i.order_id = v_order.id;

    for v_line in
      select e ->> 'itemId' as item_id, e ->> 'productId' as product_id,
             coalesce(e ->> 'size', '') as size, coalesce(e ->> 'color', '') as color,
             (e ->> 'quantity')::integer as quantity
      from jsonb_array_elements(items) with ordinality as t (e, n)
      order by n
    loop
      v_was := null;
      if v_line.item_id is not null then
        v_was := v_old -> v_line.item_id;
        if v_was is null then raise exception 'Someone else changed this order. Please open it again.'; end if;
      end if;

      select * into v_product from public.products p
      where p.id = case when v_was is null then v_line.product_id else v_was ->> 'product_id' end;
      v_found := found;
      v_kept := v_was is not null
        and v_was ->> 'size' = v_line.size and v_was ->> 'color' = v_line.color;

      if v_was is null then
        if not v_found or not v_product.in_stock then
          raise exception 'That product is not available for sale.';
        end if;
        v_name_of := v_product.name;
        v_price := v_product.price;
      else
        v_name_of := v_was ->> 'name';
        v_price := (v_was ->> 'price')::integer;
      end if;

      v_valid := v_found
        and case when cardinality(v_product.sizes) > 0 then v_line.size = any (v_product.sizes) else v_line.size = '' end
        and case when jsonb_array_length(v_product.colors) > 0
                 then v_line.color = any (public.color_names(v_product.colors)) else v_line.color = '' end;
      -- An item left as it was may have a size or colour the shop has since dropped.
      if not v_valid and not v_kept then
        raise exception 'Please choose the size and colour of % again.', v_name_of;
      end if;

      if v_valid and v_product.stock is not null then
        v_key := v_line.size || '|' || v_line.color;
        v_left := coalesce((v_product.stock ->> v_key)::integer, 0);
        if v_line.quantity > v_left then
          raise exception 'Only % of % left in that size and colour.', v_left, v_name_of;
        end if;
        update public.products set stock = jsonb_set(stock, array[v_key], to_jsonb(v_left - v_line.quantity))
        where id = v_product.id;
      end if;

      insert into public.order_items (order_id, product_id, name, price, size, color, quantity)
      values (v_order.id, case when v_found then v_product.id end, v_name_of, v_price,
              v_line.size, v_line.color, v_line.quantity);
      v_total := v_total + v_price * v_line.quantity;
      if v_found then
        v_dearest := public.add_to_look(v_dearest, v_product.category_id, v_price);
      end if;
    end loop;

    select s.look_discount into v_percent from public.settings s where s.id = 1;
    v_discount := round(public.look_total(v_dearest) * coalesce(v_percent, 0) / 100.0);
  end if;

  update public.orders o
  set customer_name = v_name, phone = v_phone, city = v_city, address = v_address, notes = v_notes,
      subtotal = v_total, discount = v_discount, delivery = save_order.delivery,
      total = v_total - v_discount + save_order.delivery,
      revision = o.revision + case when target is null then 0 else 1 end,
      -- A changed total is written down, so there is a record of it.
      admin_note = case
        when target is null or (v_same and o.delivery = save_order.delivery) then o.admin_note
        else ltrim(o.admin_note || E'\n' || format('Changed on %s. Total was Rs. %s, now Rs. %s.',
               to_char(now() at time zone 'Asia/Karachi', 'FMDD Mon YYYY'),
               o.total, v_total - v_discount + save_order.delivery), E'\n')
      end
  where o.id = v_order.id;
  return v_order.order_no;
end
$$;

-- Order tracking: needs both the order number and the phone it was placed with.
-- After 20 wrong tries in an hour for one phone, it stops answering.
create or replace function public.too_many_tries(phone text) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 20 from public.lookup_failures f
  where f.phone = too_many_tries.phone and f.at > now() - interval '1 hour'
$$;

create or replace function public.wrong_try(phone text) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.lookup_failures where at < now() - interval '1 day';
  insert into public.lookup_failures (phone) values (wrong_try.phone);
$$;
revoke execute on function public.wrong_try(text) from public, anon, authenticated;

create or replace function public.track_order(order_number bigint, phone_number text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_phone  text := public.normal_phone(phone_number);
  v_result jsonb;
begin
  if v_phone = '' then return null; end if;
  if public.too_many_tries(v_phone) then
    raise exception 'Too many wrong tries. Please try again in an hour.';
  end if;
  select jsonb_build_object('order_no', o.order_no, 'status', o.status, 'total', o.total,
                            'courier', o.courier, 'tracking', o.tracking, 'history', o.history)
  into v_result
  from public.orders o
  where o.order_no = order_number and o.phone = v_phone;
  if v_result is null then perform public.wrong_try(v_phone); end if;
  return v_result;
end
$$;

-- Custom stitching request ---------------------------------------------------

create or replace function public.submit_custom_request(request jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_name   text := trim(coalesce(request ->> 'name', ''));
  v_phone  text := public.normal_phone(request ->> 'phone');
  v_city   text := trim(coalesce(request ->> 'city', ''));
  v_fabric text := trim(coalesce(request ->> 'fabric', ''));
  v_color  text := trim(coalesce(request ->> 'color', ''));
  v_needed date;
  v_path   text := nullif(request ->> 'referencePath', '');
  v_sizes  jsonb;
  v_no     bigint;
begin
  if char_length(v_name) not between 2 and 80 then raise exception 'Please enter your name.'; end if;
  if v_phone = '' then raise exception 'Please enter a mobile number like 03XX XXXXXXX.'; end if;
  if char_length(v_city) not between 2 and 60 then raise exception 'Please enter your city.'; end if;
  if char_length(v_fabric) not between 2 and 60 then raise exception 'Please choose a fabric.'; end if;
  if char_length(v_color) not between 2 and 60 then raise exception 'Please enter a colour.'; end if;
  select jsonb_object_agg(k, request -> 'measurements' -> k) into v_sizes
  from unnest(array['length', 'bust', 'shoulder', 'sleeve']) as k
  where case when jsonb_typeof(request -> 'measurements' -> k) = 'number'
             then (request -> 'measurements' ->> k)::numeric between 1 and 100
             else false end;
  if v_sizes is null or (select count(*) from jsonb_object_keys(v_sizes)) < 4 then
    raise exception 'Please enter your measurements.';
  end if;
  if coalesce(request ->> 'neededBy', '') <> '' then
    if request ->> 'neededBy' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Please choose a date.';
    end if;
    v_needed := (request ->> 'neededBy')::date;
    if v_needed < current_date then raise exception 'The date you need it by is in the past.'; end if;
    if v_needed > current_date + 730 then raise exception 'Please choose a nearer date.'; end if;
  end if;
  if v_path is not null and v_path !~ '^[A-Za-z0-9._-]{1,100}$' then
    raise exception 'Please choose the photo again.';
  end if;
  if (select count(*) from public.custom_requests r
      where r.phone = v_phone and r.created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Too many requests from this number. Please try again later.';
  end if;

  insert into public.custom_requests
    (customer_name, phone, city, garment, fabric, color, measurements, notes, needed_by, reference_path)
  values
    (v_name, v_phone, v_city, request ->> 'garment', v_fabric, v_color, v_sizes,
     left(trim(coalesce(request ->> 'notes', '')), 500), v_needed, v_path)
  returning request_no into v_no;
  return v_no;
end
$$;

-- Questions and replies ------------------------------------------------------

create or replace function public.query_message(sender text, message text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_text text := trim(coalesce(message, ''));
begin
  if char_length(v_text) not between 1 and 1000 then
    raise exception 'Please write a message of up to 1000 characters.';
  end if;
  return jsonb_build_object('from', sender, 'text', v_text, 'at', now());
end
$$;

create or replace function public.ask_query(query jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_name  text := trim(coalesce(query ->> 'name', ''));
  v_phone text := public.normal_phone(query ->> 'phone');
  v_about text := left(trim(coalesce(query ->> 'about', '')), 60);
  v_no    bigint;
begin
  if char_length(v_name) not between 2 and 80 then raise exception 'Please enter your name.'; end if;
  if v_phone = '' then raise exception 'Please enter a mobile number like 03XX XXXXXXX.'; end if;
  if (select count(*) from public.customer_queries q
      where q.phone = v_phone and q.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many questions from this number. Please try again later.';
  end if;

  insert into public.customer_queries (customer_name, phone, about, messages)
  values (v_name, v_phone, v_about,
          jsonb_build_array(public.query_message('customer', query ->> 'text')))
  returning query_no into v_no;
  return v_no;
end
$$;

-- Reading a conversation needs both its number and the phone it belongs to.
create or replace function public.track_query(query_number bigint, phone_number text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_phone  text := public.normal_phone(phone_number);
  v_result jsonb;
begin
  if v_phone = '' then return null; end if;
  if public.too_many_tries(v_phone) then
    raise exception 'Too many wrong tries. Please try again in an hour.';
  end if;
  select jsonb_build_object('query_no', q.query_no, 'about', q.about, 'status', q.status,
                            'messages', q.messages)
  into v_result
  from public.customer_queries q
  where q.query_no = query_number and q.phone = v_phone;
  if v_result is null then perform public.wrong_try(v_phone); end if;
  return v_result;
end
$$;

-- The same for a custom request. No measurements, address or private notes.
create or replace function public.track_request(request_number bigint, phone_number text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_phone  text := public.normal_phone(phone_number);
  v_result jsonb;
begin
  if v_phone = '' then return null; end if;
  if public.too_many_tries(v_phone) then
    raise exception 'Too many wrong tries. Please try again in an hour.';
  end if;
  select jsonb_build_object('request_no', r.request_no, 'garment', r.garment, 'fabric', r.fabric,
                            'color', r.color, 'status', r.status, 'needed_by', r.needed_by,
                            -- A price still being worked out is not shown.
                            'price', case when r.status in ('new', 'cancelled') then null
                                          else r.quoted_price end)
  into v_result
  from public.custom_requests r
  where r.request_no = request_number and r.phone = v_phone;
  if v_result is null then perform public.wrong_try(v_phone); end if;
  return v_result;
end
$$;

-- Returns false for a wrong number or phone (an error would undo the record of the try).
drop function if exists public.reply_to_query(bigint, text, text);
create or replace function public.reply_to_query(query_number bigint, phone_number text, message text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := public.normal_phone(phone_number);
  v_id    uuid;
  v_count integer;
begin
  if v_phone = '' then return false; end if;
  if public.too_many_tries(v_phone) then
    raise exception 'Too many wrong tries. Please try again in an hour.';
  end if;
  select q.id, jsonb_array_length(q.messages) into v_id, v_count
  from public.customer_queries q
  where q.query_no = query_number and q.phone = v_phone
  for update;
  if v_id is null then
    perform public.wrong_try(v_phone);
    return false;
  end if;
  if v_count >= 50 then
    raise exception 'This conversation is full. Please ask a new question.';
  end if;

  update public.customer_queries q
  set messages = q.messages || public.query_message('customer', message),
      status = 'open', updated_at = now()
  where q.id = v_id;
  return true;
end
$$;

-- The shop writes first, for example about an order.
create or replace function public.message_customer(query jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_no bigint;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  insert into public.customer_queries (customer_name, phone, about, messages, status)
  values (query ->> 'name',
          coalesce(nullif(public.normal_phone(query ->> 'phone'), ''), query ->> 'phone'),
          left(coalesce(query ->> 'about', ''), 60),
          jsonb_build_array(public.query_message('shop', query ->> 'text')), 'answered')
  returning query_no into v_no;
  return v_no;
end
$$;

create or replace function public.reply_as_shop(query_id uuid, message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  update public.customer_queries q
  set messages = q.messages || public.query_message('shop', message),
      status = 'answered', updated_at = now()
  where q.id = query_id;
  if not found then raise exception 'That conversation no longer exists.'; end if;
end
$$;

-- Admin helpers --------------------------------------------------------------

-- Applies the admin's change to the stock as it is now, so pieces sold while the product
-- form was open are not put back. Same rules as src/shared/lib/stock.ts.
-- Moves stock counts to the new colour names, e.g. renames = [{"from": "Tan", "to": "Camel"}].
create or replace function public.renamed_stock(stock jsonb, renames jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  with r as (
    select x ->> 'from' as old, x ->> 'to' as new from jsonb_array_elements(renames) as x
  ),
  s as (
    select split_part(e.key, '|', 1) as size, split_part(e.key, '|', 2) as color, e.value
    from jsonb_each(stock) as e
  )
  select case when stock is null then null else coalesce(
    (select jsonb_object_agg(s.size || '|' || coalesce(r.new, s.color), s.value)
     from s left join r on r.old = s.color
     -- A removed colour's count gives way to the colour renamed to its name.
     where r.old is not null or s.color not in (select new from r)),
    '{}') end
$$;

drop function if exists public.save_stock(text, jsonb, jsonb);
create or replace function public.save_stock(
  product_id text, opened jsonb, edited jsonb, renames jsonb default '[]'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_now    jsonb;
  v_edited jsonb := nullif(edited, 'null'::jsonb);
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  select p.stock into v_now from public.products p where p.id = save_stock.product_id for update;
  v_now := public.renamed_stock(v_now, renames);
  opened := public.renamed_stock(nullif(opened, 'null'::jsonb), renames);
  -- Orders that can still be sent or returned follow the new colour name.
  update public.order_items i
  set color = x.new
  from (select e ->> 'from' as old, e ->> 'to' as new from jsonb_array_elements(renames) as e) as x,
       public.orders o
  where o.id = i.order_id and o.status not in ('cancelled', 'returned')
    and i.product_id = save_stock.product_id and i.color = x.old;
  if v_edited is not null and v_now is not null then
    select coalesce(jsonb_object_agg(key,
             case when v_now ? key
                  then greatest(0, (v_now ->> key)::integer + value::integer
                                   - coalesce((opened ->> key)::integer, 0))
                  else value::integer end), '{}')
    into v_edited
    from jsonb_each_text(v_edited);
  end if;
  update public.products p set stock = v_edited where p.id = save_stock.product_id;
end
$$;

-- Saves only the sections that were changed, so two people editing do not undo each other.
create or replace function public.save_content(changes jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  update public.settings set content = content || changes where id = 1;
end
$$;

-- The dashboard numbers, added up in the database so no order is left out.
create or replace function public.shop_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  return jsonb_build_object(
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
    'subscribers', (select count(*) from public.subscribers));
end
$$;

-- Newsletter -----------------------------------------------------------------

create or replace function public.subscribe(email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(coalesce(email, '')));
begin
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or char_length(v_email) > 120 then
    raise exception 'Please enter a valid email address.';
  end if;
  insert into public.subscribers (email) values (v_email) on conflict do nothing;
end
$$;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb, integer, text) to anon, authenticated;
grant execute on function public.save_stock(text, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.save_content(jsonb) to authenticated;
grant execute on function public.shop_stats() to authenticated;
grant execute on function public.submit_custom_request(jsonb) to anon, authenticated;
grant execute on function public.subscribe(text) to anon, authenticated;
grant execute on function public.ask_query(jsonb) to anon, authenticated;
grant execute on function public.track_query(bigint, text) to anon, authenticated;
grant execute on function public.reply_to_query(bigint, text, text) to anon, authenticated;
grant execute on function public.message_customer(jsonb) to authenticated;
grant execute on function public.reply_as_shop(uuid, text) to authenticated;
grant execute on function public.set_order_status(uuid, text) to authenticated;
grant execute on function public.track_order(bigint, text) to anon, authenticated;
grant execute on function public.track_request(bigint, text) to anon, authenticated;
grant execute on function public.save_order(uuid, integer, jsonb, jsonb, integer, text) to authenticated;

-- Photo storage --------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 2097152, '{image/jpeg,image/png,image/webp}'),
  ('custom-references', 'custom-references', false, 3145728, '{image/jpeg,image/png,image/webp}')
on conflict (id) do nothing;

drop policy if exists "admins manage product images" on storage.objects;
create policy "admins manage product images" on storage.objects
  for all to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "anyone uploads a reference photo" on storage.objects;
create policy "anyone uploads a reference photo" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'custom-references');

drop policy if exists "admins view reference photos" on storage.objects;
create policy "admins view reference photos" on storage.objects
  for select to authenticated using (bucket_id = 'custom-references' and public.is_admin());

drop policy if exists "admins delete reference photos" on storage.objects;
create policy "admins delete reference photos" on storage.objects
  for delete to authenticated using (bucket_id = 'custom-references' and public.is_admin());

-- Starting catalogue ---------------------------------------------------------

insert into public.settings (id) values (1) on conflict do nothing;

-- Same starting values as src/shared/data/content.ts. Never overwrites the admin's changes.
update public.settings set content = $content$
{
  "hero": {
    "label": "New Collection · Autumn 2026",
    "title": "Grace in Every Thread",
    "subtitle": "Thoughtfully designed modest wear for the modern woman.",
    "button": "Explore Collection",
    "image": "/site/hero-abaya.jpg",
    "sideImage": "/products/hero-dress.jpg",
    "sideTitle": "Festive Edit",
    "sideText": "Up to 30% Off"
  },
  "style": {
    "title": "One Abaya, Three Moods",
    "cards": [
      {
        "title": "Everyday Chic",
        "text": "Pair with white sneakers and a canvas tote.",
        "image": "/site/hero-abaya.jpg"
      },
      {
        "title": "Office Elegance",
        "text": "Add a slim belt and a structured bag.",
        "image": "/products/p-layla.jpg"
      },
      {
        "title": "Evening Grace",
        "text": "Finish with heels and statement gold earrings.",
        "image": "/products/p-sahar.jpg"
      }
    ]
  },
  "story": {
    "title": "Crafted With Intention",
    "text": "SEHSHA was born from a simple belief: modest fashion should feel luxurious, modern and effortless. Every piece is thoughtfully cut from premium fabrics and finished by hand, so you can move through your day with quiet confidence and grace.",
    "image": "/site/story.jpg"
  },
  "contact": {
    "tagline": "Grace in Every Thread.",
    "whatsapp": "",
    "instagram": "",
    "facebook": "",
    "tiktok": ""
  },
  "sizes": [
    {
      "size": "XS",
      "bust": "32",
      "waist": "25"
    },
    {
      "size": "S",
      "bust": "34",
      "waist": "27"
    },
    {
      "size": "M",
      "bust": "36",
      "waist": "29"
    },
    {
      "size": "L",
      "bust": "39",
      "waist": "32"
    },
    {
      "size": "XL",
      "bust": "42",
      "waist": "35"
    }
  ],
  "fabrics": [
    "Premium Nida",
    "Chiffon",
    "Linen",
    "Satin",
    "Crepe",
    "Not sure — advise me"
  ]
}
$content$::jsonb
where id = 1 and content = '{}'::jsonb;

insert into public.categories (id, name, parent_id, slot, sort) values
  ('abayas', 'Abayas', null, 'outfit', 1),
  ('dresses', 'Dresses', null, 'outfit', 2),
  ('co-ord-sets', 'Co-ord Sets', null, 'outfit', 3),
  ('tops', 'Tops', null, 'top', 4),
  ('bottoms', 'Bottoms', null, 'bottom', 5),
  ('accessories', 'Accessories', null, 'extra', 6),
  ('handbags', 'Handbags', 'accessories', 'bag', 1),
  ('jewellery', 'Jewellery', 'accessories', 'jewellery', 2),
  ('hijab-accessories', 'Hijab Accessories', 'accessories', 'extra', 3)
on conflict (id) do nothing;

insert into public.products
  (id, name, category_id, price, old_price, badge, colors, sizes, fabric, image_url, description, created_at)
values
  ('sahar', 'Sahar Pleated Abaya', 'abayas', 8500, null, 'New', '[{"name":"Black","hex":"#1f1b19"},{"name":"Beige","hex":"#d9c6a8"}]', '{XS,S,M,L,XL}', 'Premium Nida', '/products/p-sahar.jpg', 'Softly pleated from shoulder to hem, with flared sleeves that move with you.', now() - interval '14 seconds'),
  ('layla', 'Layla Kimono Abaya', 'abayas', 9900, 12500, 'Sale', '[{"name":"Taupe","hex":"#9c8b7c"},{"name":"Olive","hex":"#6b6b47"}]', '{XS,S,M,L,XL}', 'Premium Nida', '/products/p-layla.jpg', 'An open kimono silhouette with wide sleeves, made for effortless layering.', now() - interval '13 seconds'),
  ('rania', 'Rania Maxi Dress', 'dresses', 7200, null, 'New', '[{"name":"Blush","hex":"#e3c4bd"},{"name":"Ivory","hex":"#f4efe6"}]', '{XS,S,M,L,XL}', 'Chiffon', '/products/hero-dress.jpg', 'A flowing chiffon maxi with a gathered waist and bishop sleeves.', now() - interval '12 seconds'),
  ('inaya', 'Inaya Wrap Dress', 'dresses', 6400, 8000, 'Sale', '[{"name":"Sage","hex":"#9aab8f"},{"name":"Navy","hex":"#2b3550"}]', '{XS,S,M,L,XL}', null, '/products/p-inaya.jpg', 'A flattering wrap with a tie waist and soft balloon sleeves.', now() - interval '11 seconds'),
  ('zara', 'Zara Linen Co-ord', 'co-ord-sets', 6800, null, 'New', '[{"name":"Sand","hex":"#cdbb9f"},{"name":"White","hex":"#fbfaf7"}]', '{XS,S,M,L,XL}', 'Linen', '/products/p-zara.jpg', 'A breathable linen longline shirt with matching wide-leg trousers.', now() - interval '10 seconds'),
  ('mehr', 'Mehr Satin Co-ord', 'co-ord-sets', 7900, null, null, '[{"name":"Champagne","hex":"#e6d3b3"},{"name":"Black","hex":"#1f1b19"}]', '{XS,S,M,L,XL}', 'Satin', '/products/p-mehr.jpg', 'Liquid satin top and trousers for evenings that call for quiet shine.', now() - interval '9 seconds'),
  ('aiza', 'Aiza Pearl Hijab Pin Set', 'hijab-accessories', 1800, null, 'New', '[{"name":"Gold","hex":"#c9a86a"}]', '{}', null, '/products/p-aiza.jpg', 'Six gold-tone pins finished with lustrous faux pearls.', now() - interval '8 seconds'),
  ('noor', 'Noor Structured Tote', 'handbags', 5500, 6500, 'Sale', '[{"name":"Tan","hex":"#a8693b"},{"name":"Black","hex":"#1f1b19"}]', '{}', 'Vegan leather', '/products/p-noor.jpg', 'A roomy structured tote in smooth vegan leather.', now() - interval '7 seconds'),
  ('amal', 'Amal Tunic Top', 'tops', 3200, null, 'New', '[{"name":"Sage","hex":"#9aab8f"}]', '{XS,S,M,L,XL}', 'Cotton', '/products/top-tunic.svg', 'A relaxed long tunic with a button placket.', now() - interval '6 seconds'),
  ('hana', 'Hana Wide-Leg Trousers', 'bottoms', 2900, null, null, '[{"name":"Espresso","hex":"#2e2521"}]', '{XS,S,M,L,XL}', 'Crepe', '/products/bottom-trousers.svg', 'High-waisted wide legs that fall cleanly.', now() - interval '5 seconds'),
  ('dua', 'Dua Pleated Skirt', 'bottoms', 3400, null, null, '[{"name":"Rose","hex":"#c9a9a6"}]', '{XS,S,M,L,XL}', 'Chiffon', '/products/bottom-skirt.svg', 'A floor-length pleated skirt with soft movement.', now() - interval '4 seconds'),
  ('mina', 'Mina Shoulder Bag', 'handbags', 4200, null, 'New', '[{"name":"Tan","hex":"#a8693b"}]', '{}', 'Vegan leather', '/products/bag-shoulder.svg', 'A compact flap bag with a curved handle.', now() - interval '3 seconds'),
  ('rida', 'Rida Pearl Drop Earrings', 'jewellery', 1500, null, null, '[{"name":"Gold","hex":"#c9a86a"}]', '{}', null, '/products/jewel-earrings.svg', 'Gold-tone drops finished with a faux pearl.', now() - interval '2 seconds'),
  ('sana', 'Sana Layered Necklace', 'jewellery', 2100, null, null, '[{"name":"Gold","hex":"#c9a86a"}]', '{}', null, '/products/jewel-necklace.svg', 'Two fine layers with a single drop pendant.', now() - interval '1 seconds')
on conflict (id) do nothing;
