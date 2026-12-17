-- SEHSHA database (PostgreSQL on Supabase), for a NEW project.
-- Paste the whole file into Supabase > SQL Editor and run it. It is safe to run more than once.
--
-- The website never talks to these tables directly: only the Next.js server does (src/server).
-- The rules (prices, stock, limits) are written there.
--
-- A database set up for the earlier version already has these tables: do not run this on it.
-- Once the new site is live, run cleanup-old-backend.sql there instead.

-- Tables ---------------------------------------------------------------------

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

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
  delivery_charge integer not null default 250 check (delivery_charge between 0 and 100000),
  look_discount   integer not null default 10 check (look_discount between 0 and 90),
  -- The shop's words and picture addresses, edited under "Site Content" in the admin panel.
  content         jsonb not null default '{}'
);

-- Used by the rule that no size or colour is listed twice on a product.
create or replace function public.no_repeats(list text[]) returns boolean
language sql immutable set search_path = '' as $$
  select count(*) = count(distinct lower(v)) from unnest(list) as v
$$;
create or replace function public.color_names(colors jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(c ->> 'name'), '{}') from jsonb_array_elements(colors) as c
$$;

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
  created_at  timestamptz not null default now(),
  constraint products_sensible check (
    price <= 1000000
    and (old_price is null or (old_price > price and old_price <= 1000000))
    and public.no_repeats(sizes)
    and public.no_repeats(public.color_names(colors)))
);

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  order_no       bigint generated always as identity (start with 1001),
  customer_name  text not null,
  phone          text not null,
  city           text not null,
  address        text not null,
  notes          text not null default '',
  subtotal       integer not null default 0,
  discount       integer not null default 0,
  delivery       integer not null default 0,
  total          integer not null default 0,
  status         text not null default 'pending'
                 check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'received', 'refunded')),
  courier        text not null default '',
  tracking       text not null default '',
  admin_note     text not null default '',
  history        jsonb not null default jsonb_build_array(jsonb_build_object('status', 'pending', 'at', now())),
  -- Goes up each time the shop changes an order, so two people cannot overwrite each other.
  revision       integer not null default 0,
  -- A checkout sent twice (a retry on a weak connection) carries the same reference.
  client_ref     text,
  created_at     timestamptz not null default now()
);
create unique index if not exists orders_client_ref_idx
  on public.orders (phone, client_ref) where client_ref is not null;

create table if not exists public.order_items (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references public.orders (id) on delete cascade,
  product_id text references public.products (id) on delete set null,
  name       text not null,
  price      integer not null,
  size       text not null default '',
  color      text not null default '',
  quantity   integer not null check (quantity between 1 and 100)
);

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
  quoted_price   integer check (quoted_price > 0 and quoted_price <= 1000000),
  admin_note     text not null default '',
  created_at     timestamptz not null default now(),
  constraint price_before_work check (status in ('new', 'cancelled') or quoted_price is not null)
);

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
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_phone_idx on public.orders (phone, created_at);
create index if not exists custom_requests_phone_idx on public.custom_requests (phone, created_at);
create index if not exists customer_queries_phone_idx on public.customer_queries (phone, created_at);
create index if not exists lookup_failures_idx on public.lookup_failures (phone, at);

-- Access rules ---------------------------------------------------------------
-- Supabase also offers these tables through a public web address. Row level security with
-- no rules closes that door completely. The Next.js server connects as the database owner,
-- so it is not affected, and it checks who is an admin itself.

alter table public.admins           enable row level security;
alter table public.categories       enable row level security;
alter table public.settings         enable row level security;
alter table public.products         enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.custom_requests  enable row level security;
alter table public.customer_queries enable row level security;
alter table public.lookup_failures  enable row level security;
alter table public.subscribers      enable row level security;

revoke all on public.admins, public.categories, public.settings, public.products, public.orders,
  public.order_items, public.custom_requests, public.customer_queries, public.lookup_failures,
  public.subscribers from anon, authenticated;
revoke execute on function public.new_query_no() from public, anon, authenticated;

-- Photo storage --------------------------------------------------------------

-- Used by the storage rules below: is the signed-in person an admin?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;
grant execute on function public.is_admin() to anon, authenticated;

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
