// Runs schema.sql on an in-memory Postgres (npm run test:db), with minimal Supabase stand-ins.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema auth, storage to anon, authenticated;
  grant select, insert, delete on storage.objects to anon, authenticated;
`);
const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
await db.exec(schema);
await db.exec(schema); // must be safe to run twice

const ADMIN = "00000000-0000-0000-0000-000000000001";
const OTHER = "00000000-0000-0000-0000-000000000002";
await db.exec(`insert into auth.users values ('${ADMIN}','a@x.io'), ('${OTHER}','b@x.io');
  insert into public.admins values ('${ADMIN}');`);

let failed = 0;
async function as(role, uid, sql, params) {
  await db.exec(`set test.uid = '${uid}'; set role ${role};`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec("reset role; reset test.uid;");
  }
}
async function check(name, fn) {
  try {
    const ok = await fn();
    console.log(ok ? "PASS" : "FAIL", name);
    if (!ok) failed++;
  } catch (e) {
    console.log("FAIL", name, "->", e.message);
    failed++;
  }
}
const rejects = (p) =>
  p.then(
    () => false,
    () => true,
  );

const customer = {
  name: "Test Person",
  phone: "0300 1234567",
  city: "Bhakkar",
  address: "House 1, Street 2",
};
const item = { productId: "sahar", size: "M", color: "Black", quantity: 2, price: 1 };
const order = (c, i) =>
  as("anon", "", "select public.place_order($1::jsonb, $2::jsonb) as no", [
    JSON.stringify(c),
    JSON.stringify(i),
  ]);

await check(
  "visitor reads 14 products",
  async () => (await as("anon", "", "select * from public.products")).rows.length === 14,
);
await check("visitor cannot add a product", () =>
  rejects(
    as(
      "anon",
      "",
      "insert into public.products (name,category_id,price,image_url) values ('x','abayas',1,'x')",
    ),
  ),
);
await check("visitor cannot read orders", () =>
  rejects(as("anon", "", "select * from public.orders")),
);
await check("visitor cannot insert an order directly", () =>
  rejects(
    as(
      "anon",
      "",
      "insert into public.orders (customer_name,phone,city,address) values ('a','b','c','d')",
    ),
  ),
);
await check(
  "visitor places an order",
  async () => Number((await order(customer, [item])).rows[0].no) === 1001,
);
await check(
  "total comes from database price, not the browser",
  async () => (await db.query("select total from public.orders")).rows[0].total === 17250,
);
await check("bad size rejected", () => rejects(order(customer, [{ ...item, size: "XXL" }])));
await check("bad colour rejected", () => rejects(order(customer, [{ ...item, color: "Pink" }])));
await check("quantity 0 rejected", () => rejects(order(customer, [{ ...item, quantity: 0 }])));
await check("empty cart rejected", () => rejects(order(customer, [])));
await check("bad phone rejected", () => rejects(order({ ...customer, phone: "12" }, [item])));
await check("unknown product rejected", () =>
  rejects(order(customer, [{ ...item, productId: "nope" }])),
);
await check(
  "failed orders leave nothing behind",
  async () => (await db.query("select count(*)::int n from public.orders")).rows[0].n === 1,
);
await check(
  "accessory orders with no size",
  async () =>
    !!(await order(customer, [{ productId: "noor", size: "", color: "Tan", quantity: 1 }])).rows[0]
      .no,
);
await check("out of stock rejected", async () => {
  await db.exec("update public.products set in_stock = false where id = 'layla'");
  return rejects(order(customer, [{ productId: "layla", size: "M", color: "Taupe", quantity: 1 }]));
});
await check("a 4th order waiting to be confirmed is refused", async () => {
  await order(customer, [item]);
  return rejects(order(customer, [item]));
});
await check(
  "signed-in non-admin sees no orders",
  async () => (await as("authenticated", OTHER, "select * from public.orders")).rows.length === 0,
);
await check("signed-in non-admin cannot add a product", () =>
  rejects(
    as(
      "authenticated",
      OTHER,
      "insert into public.products (name,category_id,price,image_url) values ('x','abayas',1,'x')",
    ),
  ),
);
await check("signed-in non-admin cannot make themselves admin", () =>
  rejects(as("authenticated", OTHER, `insert into public.admins values ('${OTHER}')`)),
);
await check(
  "admin sees orders",
  async () => (await as("authenticated", ADMIN, "select * from public.orders")).rows.length === 3,
);
await check("admin cannot write status directly", () =>
  rejects(as("authenticated", ADMIN, "update public.orders set status='shipped'")),
);
await check(
  "admin updates payment and tracking",
  async () =>
    (
      await as(
        "authenticated",
        ADMIN,
        "update public.orders set payment_status='received', tracking='T1' where order_no=1001 returning id",
      )
    ).rows.length === 1,
);
await check("admin adds and deletes a product", async () => {
  const r = await as(
    "authenticated",
    ADMIN,
    "insert into public.products (name,category_id,price,image_url) values ('New','abayas',100,'x') returning id",
  );
  return (
    (
      await as("authenticated", ADMIN, "delete from public.products where id=$1 returning id", [
        r.rows[0].id,
      ])
    ).rows.length === 1
  );
});
await check("deleting a product keeps order history", async () => {
  await as("authenticated", ADMIN, "delete from public.products where id='noor'");
  return (
    (await db.query("select name from public.order_items where name = 'Noor Structured Tote'")).rows
      .length === 1
  );
});

const req = {
  name: "Test Person",
  phone: "03001234567",
  city: "Bhakkar",
  garment: "Abaya",
  fabric: "Nida",
  color: "Black",
  measurements: { length: 54, bust: 36, shoulder: 15, sleeve: 23 },
  neededBy: "",
  status: "delivered",
  quoted_price: 1,
};
const custom = (r) =>
  as("anon", "", "select public.submit_custom_request($1::jsonb) as no", [JSON.stringify(r)]);
await check(
  "visitor sends a custom request",
  async () => Number((await custom(req)).rows[0].no) === 501,
);
await check("visitor cannot set status or price", async () => {
  const r = (await db.query("select status, quoted_price from public.custom_requests")).rows[0];
  return r.status === "new" && r.quoted_price === null;
});
await check("unsupported garment rejected", () => rejects(custom({ ...req, garment: "Suit" })));
await check("past date rejected", () => rejects(custom({ ...req, neededBy: "2000-01-01" })));
await check("visitor cannot read requests", () =>
  rejects(as("anon", "", "select * from public.custom_requests")),
);
await check("visitor subscribes, duplicate is fine", async () => {
  await as("anon", "", "select public.subscribe('A@b.co')");
  await as("anon", "", "select public.subscribe('a@b.co')");
  return (await db.query("select count(*)::int n from public.subscribers")).rows[0].n === 1;
});
await check("visitor cannot read subscribers", () =>
  rejects(as("anon", "", "select * from public.subscribers")),
);
await check("visitor can upload a reference photo only", async () => {
  await as("anon", "", "insert into storage.objects values ('custom-references','a.jpg')");
  return rejects(as("anon", "", "insert into storage.objects values ('product-images','a.jpg')"));
});
await check(
  "visitor cannot view reference photos",
  async () => (await as("anon", "", "select * from storage.objects")).rows.length === 0,
);

// ---- categories, discount, stock, status steps and tracking ----
const q = async (sql) => (await db.query(sql)).rows[0];
const setStatus = (id, status, role = "authenticated", uid = ADMIN) =>
  as(role, uid, "select public.set_order_status($1, $2)", [id, status]);
const look = [
  { productId: "sahar", size: "M", color: "Black", quantity: 1 },
  { productId: "mina", size: "", color: "Tan", quantity: 1 },
  { productId: "rida", size: "", color: "Gold", quantity: 1 },
];
const buyer = { ...customer, phone: "03110000000" };

await check(
  "admin adds a subcategory",
  async () =>
    (
      await as(
        "authenticated",
        ADMIN,
        "insert into public.categories (name,parent_id,slot) values ('Clutches','accessories','bag') returning id",
      )
    ).rows.length === 1,
);
await check("visitor cannot add a category", () =>
  rejects(as("anon", "", "insert into public.categories (name) values ('x')")),
);
await check("category with products cannot be deleted", () =>
  rejects(as("authenticated", ADMIN, "delete from public.categories where id='abayas'")),
);
await check("visitor cannot change delivery charge", () =>
  rejects(as("anon", "", "update public.settings set delivery_charge = 0")),
);
await db.exec(`update public.products set stock = '{"|Tan": 2}' where id = 'mina'`);
await check("three different look pieces get 10% off", async () => {
  const no = (await order(buyer, look)).rows[0].no;
  const o = await q(
    `select subtotal, discount, delivery, total from public.orders where order_no = ${no}`,
  );
  return o.subtotal === 14200 && o.discount === 1420 && o.delivery === 250 && o.total === 13030;
});
await check(
  "stock goes down",
  async () =>
    (await q("select stock->>'|Tan' as n from public.products where id='mina'")).n === "1",
);
await check("cannot buy more than is left", () =>
  rejects(order(buyer, [{ productId: "mina", size: "", color: "Tan", quantity: 2 }])),
);
const placed = await q("select id, order_no from public.orders where phone = '03110000000'");
await check("visitor cannot change an order's status", () =>
  rejects(setStatus(placed.id, "confirmed", "anon", "")),
);
await check("non-admin cannot change status", () =>
  rejects(setStatus(placed.id, "confirmed", "authenticated", OTHER)),
);
await check("cannot skip a status step", () => rejects(setStatus(placed.id, "delivered")));
await check("cancelling restores stock and records history", async () => {
  await setStatus(placed.id, "confirmed");
  await setStatus(placed.id, "cancelled");
  const o = await q(
    `select jsonb_array_length(history) n from public.orders where id = '${placed.id}'`,
  );
  const s = await q("select stock->>'|Tan' as n from public.products where id='mina'");
  return o.n === 3 && s.n === "2";
});
await check("cancelled order cannot be restarted", () =>
  rejects(setStatus(placed.id, "confirmed")),
);
await check("tracking needs the right phone", async () => {
  const track = async (phone) =>
    (await as("anon", "", "select public.track_order($1, $2) as t", [placed.order_no, phone]))
      .rows[0].t;
  const found = await track("0311-0000000");
  return (
    found?.status === "cancelled" && !("address" in found) && (await track("03999999999")) === null
  );
});

// ---- questions and replies ----
const asker = { name: "Test Person", phone: "0322 0000000", about: "Order #1001", text: "Hello?" };
const ask = (query) =>
  as("anon", "", "select public.ask_query($1::jsonb) as no", [JSON.stringify(query)]);
const thread = async (no, phone) =>
  (await as("anon", "", "select public.track_query($1, $2) as t", [no, phone])).rows[0].t;
const reply = (no, phone, text) =>
  as("anon", "", "select public.reply_to_query($1, $2, $3)", [no, phone, text]);

let asked;
await check("visitor asks a question", async () => {
  asked = Number((await ask(asker)).rows[0].no);
  return asked >= 100000 && asked <= 999999;
});
await check("empty question rejected", () => rejects(ask({ ...asker, text: "  " })));
await check("too long question rejected", () => rejects(ask({ ...asker, text: "a".repeat(1001) })));
await check("visitor cannot read the questions table", () =>
  rejects(as("anon", "", "select * from public.customer_queries")),
);
await check("conversation needs the right phone", async () => {
  return (
    (await thread(asked, "03220000000"))?.status === "open" &&
    (await thread(asked, "03999999999")) === null
  );
});
await check("another phone cannot reply", async () => {
  const { rows } = await reply(asked, "03999999999", "hi");
  return rows[0].reply_to_query === false;
});
const queryId = (await q(`select id from public.customer_queries where query_no = ${asked}`)).id;
await check("visitor cannot reply as the shop", () =>
  rejects(as("anon", "", "select public.reply_as_shop($1, 'x')", [queryId])),
);
await check("non-admin cannot reply as the shop", () =>
  rejects(as("authenticated", OTHER, "select public.reply_as_shop($1, 'x')", [queryId])),
);
await check("admin reply reaches the customer, and they can answer", async () => {
  await as("authenticated", ADMIN, "select public.reply_as_shop($1, 'Yes we can')", [queryId]);
  const answered = await thread(asked, "03220000000");
  await reply(asked, "03220000000", "Thank you");
  const reopened = await thread(asked, "03220000000");
  return (
    answered.status === "answered" &&
    answered.messages[1].from === "shop" &&
    reopened.status === "open" &&
    reopened.messages.length === 3
  );
});
await check("admin closes but cannot rewrite messages", async () => {
  const closed = await as(
    "authenticated",
    ADMIN,
    "update public.customer_queries set status='closed' where id=$1 returning id",
    [queryId],
  );
  return (
    closed.rows.length === 1 &&
    (await rejects(as("authenticated", ADMIN, "update public.customer_queries set messages='[]'")))
  );
});
await check(
  "admin can message a customer first",
  async () =>
    Number(
      (
        await as("authenticated", ADMIN, "select public.message_customer($1::jsonb) as no", [
          JSON.stringify(asker),
        ])
      ).rows[0].no,
    ) >= 100000,
);
await check("visitor cannot use the shop's message function", () =>
  rejects(as("anon", "", "select public.message_customer($1::jsonb)", [JSON.stringify(asker)])),
);
await check("admin corrects a custom order's details", async () => {
  const r = await as(
    "authenticated",
    ADMIN,
    `update public.custom_requests set color='Navy', measurements='{"length":55}' where request_no=501 returning id`,
  );
  return r.rows.length === 1;
});

// ---- site content ----
await check("starting words and pictures are in the database", async () => {
  const { content } = await q("select content from public.settings");
  return content.style.cards.length === 3 && content.hero.title === "Grace in Every Thread";
});
await check("visitor cannot change the site content", () =>
  rejects(as("anon", "", "update public.settings set content = '{}'")),
);
await check("admin changes the site content, and running the file again keeps it", async () => {
  await as("authenticated", ADMIN, `update public.settings set content = '{"fabrics":["Silk"]}'`);
  await db.exec(schema);
  return (await q("select content->'fabrics'->>0 as f from public.settings")).f === "Silk";
});

// ---- the loopholes that were closed ----
await db.exec(schema); // still safe to run again
const count = async (sql) => (await q(sql)).n;
const fresh = (phone) => ({ ...customer, phone });
const place = (c, lines, total = null, ref = null) =>
  as("anon", "", "select public.place_order($1::jsonb, $2::jsonb, $3, $4) as no", [
    JSON.stringify(c),
    JSON.stringify(lines),
    total,
    ref,
  ]);
const one = [{ productId: "dua", size: "M", color: "Rose", quantity: 1 }];

await check("one phone written four ways is one customer", async () => {
  await place(fresh("+92 333 1112222"), one);
  await place(fresh("0333-1112222"), one);
  await place(fresh("923331112222"), one);
  return (
    (await rejects(place(fresh("00923331112222"), one))) &&
    (await count("select count(*)::int n from public.orders where phone = '03331112222'")) === 3
  );
});
await check("a made-up phone like 0000000000 is refused", () =>
  rejects(place(fresh("0000000000"), one)),
);
await check("repeated lines cannot get past the quantity limit", () =>
  rejects(place(fresh("03400000001"), Array(30).fill({ ...one[0], quantity: 10 }))),
);
await check("more than 10 of one kind is refused", () =>
  rejects(place(fresh("03400000001"), [one[0], { ...one[0], quantity: 10 }])),
);
await check("a size for a product without sizes is refused", () =>
  rejects(
    place(fresh("03400000001"), [
      { productId: "rida", size: "x".repeat(5000), color: "Gold", quantity: 1 },
    ]),
  ),
);
await check("a changed price is not charged silently", () =>
  rejects(place(fresh("03400000002"), one, 1)),
);
await check("a retried checkout is one order", async () => {
  const a = (await place(fresh("03400000003"), one, null, "ref-1")).rows[0].no;
  const b = (await place(fresh("03400000003"), one, null, "ref-1")).rows[0].no;
  return a === b;
});
await check("two cheap extras do not discount the whole cart", async () => {
  await db.exec("update public.products set stock = null, in_stock = true");
  const lines = [
    { productId: "sahar", size: "M", color: "Black", quantity: 10 },
    { productId: "rida", size: "", color: "Gold", quantity: 1 },
    { productId: "aiza", size: "", color: "Gold", quantity: 1 },
  ];
  const no = (await place(fresh("03400000004"), lines)).rows[0].no;
  const o = await q(`select discount from public.orders where order_no = ${no}`);
  return o.discount === 1180; // 10% of one abaya, one earring and one pin set
});
await check("saving a product does not bring back sold stock", async () => {
  await db.exec(`update public.products set stock = '{"M|Rose": 0}' where id = 'dua'`);
  await as(
    "authenticated",
    ADMIN,
    `select public.save_stock('dua', '{"M|Rose": 2}', '{"M|Rose": 2}')`,
  );
  const same = await q("select stock->>'M|Rose' as n from public.products where id = 'dua'");
  await as(
    "authenticated",
    ADMIN,
    `select public.save_stock('dua', '{"M|Rose": 2}', '{"M|Rose": 7}')`,
  );
  const added = await q("select stock->>'M|Rose' as n from public.products where id = 'dua'");
  return same.n === "0" && added.n === "5";
});
await check(
  "visitor cannot change stock, content or read totals",
  async () =>
    (await rejects(as("anon", "", `select public.save_stock('dua', null, null)`))) &&
    (await rejects(as("anon", "", `select public.save_content('{}')`))) &&
    (await rejects(as("anon", "", "select public.shop_stats()"))),
);
await check("odd measurements are refused", () =>
  rejects(custom({ ...req, phone: "03400000005", measurements: { length: { toString: 1 } } })),
);
await check("guessing order numbers is stopped", async () => {
  const guess = (n) => as("anon", "", "select public.track_order($1, $2) as t", [n, "03400000006"]);
  for (let n = 1; n <= 20; n++) await guess(n);
  return rejects(guess(21));
});
await check("only cancelled orders can be deleted", async () => {
  const pending = await q("select id from public.orders where status = 'pending' limit 1");
  const kept = await as(
    "authenticated",
    ADMIN,
    "delete from public.orders where id = $1 returning id",
    [pending.id],
  );
  await setStatus(pending.id, "cancelled");
  const gone = await as(
    "authenticated",
    ADMIN,
    "delete from public.orders where id = $1 returning id",
    [pending.id],
  );
  return kept.rows.length === 0 && gone.rows.length === 1;
});
await check("a price is required before work starts", () =>
  rejects(as("authenticated", ADMIN, "update public.custom_requests set status = 'stitching'")),
);
await check("refunded orders are not counted as sales", async () => {
  const stats = async () =>
    (await as("authenticated", ADMIN, "select public.shop_stats() as s")).rows[0].s;
  const order = await q("select id, total from public.orders where status = 'pending' limit 1");
  for (const next of ["confirmed", "shipped", "delivered"]) await setStatus(order.id, next);
  const before = await stats();
  await as(
    "authenticated",
    ADMIN,
    "update public.orders set payment_status = 'refunded' where id = $1",
    [order.id],
  );
  return before.sales - (await stats()).sales === order.total;
});

await check("Urdu digits are the same phone number", async () => {
  const one = async (raw) =>
    (await db.query("select public.normal_phone($1) as p", [raw])).rows[0].p;
  return (
    (await one("۰۳۱۱۱۱۱۱۱۱۱")) === "03111111111" && (await one("٠٣١١١١١١١١١")) === "03111111111"
  );
});
await check("silly prices and repeated sizes or colours are refused", async () => {
  const change = (set) =>
    rejects(as("authenticated", ADMIN, `update public.products set ${set} where id = 'rida'`));
  return (
    (await change("price = 2000000")) &&
    (await change("old_price = 10")) &&
    (await change("sizes = '{M,m}'")) &&
    (await change(`colors = '[{"name":"Tan"},{"name":"tan"}]'`)) &&
    (await rejects(
      as("authenticated", ADMIN, "update public.settings set delivery_charge = 999999999"),
    ))
  );
});
await check("renamed and removed colours keep stock right", async () => {
  const stock = async () =>
    (await db.query("select stock from public.products where id = 'zara'")).rows[0].stock;
  const place = async (color) =>
    (
      await order({ ...customer, phone: "03400000077" }, [
        { productId: "zara", size: "M", color, quantity: 2 },
      ])
    ).rows[0].no;
  const idOf = async (no) =>
    (await db.query(`select id from public.orders where order_no = ${no}`)).rows[0].id;
  const cancel = async (no) =>
    as("authenticated", ADMIN, "select public.set_order_status($1, 'cancelled')", [await idOf(no)]);

  await db.exec(`update public.products set stock = '{"M|Sand": 5}' where id = 'zara'`);
  const first = await place("Sand");
  // The admin renames Sand to Camel without touching the count (3 left).
  await db.exec(
    `update public.products set colors = '[{"name":"Camel"},{"name":"White"}]' where id = 'zara'`,
  );
  await as(
    "authenticated",
    ADMIN,
    `select public.save_stock('zara', '{"M|Sand": 3}', '{"M|Camel": 3}',
       '[{"from":"Sand","to":"Camel"}]')`,
  );
  const item = await db.query(
    `select color from public.order_items where order_id = '${await idOf(first)}'`,
  );
  const renamed = (await stock())["M|Camel"] === 3 && item.rows[0].color === "Camel";
  await cancel(first);
  const returned = (await stock())["M|Camel"] === 5;

  const second = await place("Camel");
  await db.exec(`update public.products set colors = '[{"name":"White"}]' where id = 'zara'`);
  await cancel(second);
  return renamed && returned && (await stock())["M|Camel"] === 3;
});

const caller = {
  name: "Phone Buyer",
  phone: "03400000088",
  city: "Bhakkar",
  address: "House 9, Street 9",
};
const save = (
  target,
  revision,
  c,
  items,
  delivery,
  ref = null,
  role = "authenticated",
  uid = ADMIN,
) =>
  as(role, uid, "select public.save_order($1, $2, $3::jsonb, $4::jsonb, $5, $6) as no", [
    target,
    revision,
    JSON.stringify(c),
    JSON.stringify(items),
    delivery,
    ref,
  ]);
const orderBy = async (no) =>
  (await db.query(`select * from public.orders where order_no = ${no}`)).rows[0];
const itemsOf = async (id) =>
  (await db.query(`select * from public.order_items where order_id = '${id}' order by id`)).rows;
const amalStock = async (size) =>
  (await db.query(`select stock->>'${size}|Sage' as n from public.products where id = 'amal'`))
    .rows[0].n;
const amal = (size, quantity, itemId) => ({
  productId: "amal",
  size,
  color: "Sage",
  quantity,
  itemId,
});
let manual;

await check(
  "only the admin can write an order by hand",
  async () =>
    (await rejects(save(null, 0, caller, [amal("M", 1)], 0, null, "anon", ""))) &&
    (await rejects(save(null, 0, caller, [amal("M", 1)], 0, null, "authenticated", OTHER))),
);
await check("the admin writes a phone order, once even if sent twice", async () => {
  await db.exec(
    `update public.products set stock = '{"M|Sage": 30, "L|Sage": 4}' where id = 'amal'`,
  );
  const no = (await save(null, 0, caller, [amal("M", 25)], 100, "ref-1")).rows[0].no;
  const again = (await save(null, 0, caller, [amal("M", 25)], 100, "ref-1")).rows[0].no;
  manual = await orderBy(no);
  return (
    again === no &&
    manual.status === "confirmed" &&
    manual.total === 25 * 3200 + 100 &&
    (await amalStock("M")) === "5"
  );
});
await check("an edit moves stock, keeps the old price and records the change", async () => {
  await db.exec("update public.products set price = 3500 where id = 'amal'");
  const [line] = await itemsOf(manual.id);
  await save(manual.id, 0, caller, [amal("L", 3, line.id), amal("M", 2)], 200);
  const [kept, added] = await itemsOf(manual.id);
  manual = await orderBy(manual.order_no);
  return (
    kept.price === 3200 &&
    added.price === 3500 &&
    manual.total === 3 * 3200 + 2 * 3500 + 200 &&
    manual.admin_note.includes("Total was Rs. 80100") &&
    (await amalStock("M")) === "28" &&
    (await amalStock("L")) === "1"
  );
});
await check("an edit that cannot be done changes nothing", async () => {
  const [line] = await itemsOf(manual.id);
  const tooMany = await rejects(save(manual.id, 1, caller, [amal("L", 9, line.id)], 200));
  const stale = await rejects(save(manual.id, 0, caller, [amal("M", 1)], 200));
  const stranger = await rejects(save(manual.id, 1, caller, [amal("M", 1, 999999)], 200));
  return (
    tooMany &&
    stale &&
    stranger &&
    (await itemsOf(manual.id)).length === 2 &&
    (await amalStock("L")) === "1" &&
    (await amalStock("M")) === "28"
  );
});
await check("changing only the address leaves prices and stock alone", async () => {
  const lines = (await itemsOf(manual.id)).map((i) => amal(i.size, i.quantity, i.id));
  await db.exec("update public.settings set look_discount = 50 where id = 1");
  await save(manual.id, 1, { ...caller, address: "New house, new street" }, lines, 200);
  const now = await orderBy(manual.order_no);
  await db.exec("update public.settings set look_discount = 10 where id = 1");
  return (
    now.total === manual.total &&
    now.address === "New house, new street" &&
    now.admin_note === manual.admin_note &&
    (await amalStock("M")) === "28"
  );
});
await check("a shipped order cannot be changed", async () => {
  await as("authenticated", ADMIN, "select public.set_order_status($1, 'shipped')", [manual.id]);
  return rejects(save(manual.id, 2, caller, [amal("M", 1)], 0));
});
await check("a customer checks a custom request, price only once it is sent", async () => {
  const phone = "03400000099";
  const no = (await custom({ ...req, phone })).rows[0].no;
  const read = async (p) =>
    (await as("anon", "", "select public.track_request($1, $2) as r", [no, p])).rows[0].r;
  const change = (set) =>
    as("authenticated", ADMIN, `update public.custom_requests set ${set} where request_no = ${no}`);
  await change("quoted_price = 9000, admin_note = 'secret'");
  const early = await read(phone);
  await change("status = 'quoted'");
  const sent = await read("+92 340 0000099");
  return (
    early.price === null &&
    sent.price === 9000 &&
    !("admin_note" in sent) &&
    !("measurements" in sent) &&
    (await read("03999999999")) === null
  );
});

console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
