import {
  editableStatuses,
  nextStatuses,
  priceChanged,
  type Customer,
  type Order,
  type OrderChanges,
  type OrderCheck,
  type OrderInput,
  type OrderLine,
  type OrderStatus,
  type TrackedOrder,
} from "@/shared/api/types";
import {
  MAX_ADMIN_QUANTITY,
  MAX_DELIVERY,
  MAX_PIECES,
  MAX_QUANTITY,
  MAX_WAITING,
} from "@/shared/lib/limits";
import { orderLines, orderTotals, sameItems } from "@/shared/lib/order-edit";
import { available, hasVariant, quote, variantKey } from "@/shared/lib/pricing";
import { checkoutSchema } from "@/shop/lib/validation";
import { readPricing, readProducts } from "./catalog";
import { changeOne, db, type Db } from "./db";
import { fail } from "./errors";
import { findByPhone } from "./guards";
import { lockProduct, lockProducts, moveStock } from "./stock";

// Orders. Prices and stock always come from the database, never from the visitor's browser.

type Item = Order["order_items"][number];

/** The checkout form's own rules, checked again here. Returns tidied values. */
function checkCustomer(customer: Customer) {
  const notes = customer.notes.trim().slice(0, 500);
  const parsed = checkoutSchema.safeParse({ ...customer, notes });
  if (!parsed.success) return fail(parsed.error.issues[0]!.message);
  return parsed.data;
}

/** The same form sent twice (a retry on a weak connection) must not be two orders. */
async function earlierOrder(tx: Db, phone: string, ref: string | undefined) {
  if (!ref) return undefined;
  const [same] = await tx.query<{ order_no: number }>(
    "select order_no::int as order_no from public.orders where phone = $1 and client_ref = $2",
    [phone, ref.slice(0, 64)],
  );
  return same?.order_no;
}

/** One phone at a time: a second request from it waits until the first has finished. */
const lockPhone = (tx: Db, phone: string) =>
  tx.query("select pg_advisory_xact_lock(hashtext($1))", [phone]);

/** All the lines of an order in one statement. */
const insertItems = (tx: Db, orderId: string, items: Omit<Item, "id">[]) =>
  tx.query(
    `insert into public.order_items (order_id, product_id, name, price, size, color, quantity)
     select $1::uuid, i.product_id, i.name, i.price, i.size, i.color, i.quantity
     from jsonb_to_recordset($2::text::jsonb)
       as i(product_id text, name text, price int, size text, color text, quantity int)`,
    [orderId, JSON.stringify(items)],
  );

/** Adds up repeated lines and checks each one against the products as they are now. */
async function checkCart(tx: Db, items: OrderLine[]) {
  if (!items.length || items.length > 30) fail("Your cart is empty or too large.");
  const merged = new Map<string, OrderLine>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      fail(`Quantity must be between 1 and ${MAX_QUANTITY}.`);
    }
    const key = `${item.productId}|${item.size}|${item.color}`;
    const earlier = merged.get(key)?.quantity ?? 0;
    merged.set(key, { ...item, quantity: earlier + item.quantity });
  }
  const wanted = [...merged.values()];
  if (wanted.reduce((n, l) => n + l.quantity, 0) > MAX_PIECES) {
    fail(`An order can hold up to ${MAX_PIECES} pieces. For more, please ask us.`);
  }

  await lockProducts(
    tx,
    wanted.map((l) => l.productId),
  );
  const lines = [];
  for (const item of wanted) {
    const product = await lockProduct(tx, item.productId);
    if (!product?.inStock) return fail("An item in your cart is no longer available.");
    if (!hasVariant(product, item.size, item.color)) {
      fail(`Please choose the size and colour of ${product.name} again.`);
    }
    if (item.quantity > MAX_QUANTITY) fail(`Quantity must be between 1 and ${MAX_QUANTITY}.`);
    const left = available(product, item.size, item.color);
    if (item.quantity > left) fail(`Only ${left} of ${product.name} left in that size and colour.`);
    lines.push({ ...item, product });
  }
  return lines;
}

/** A visitor's checkout. Returns the order number. */
export async function placeOrder(customer: Customer, items: OrderLine[], check: OrderCheck = {}) {
  const { name, phone, city, address, notes } = checkCustomer(customer);

  // A transaction: either the whole order is saved, or nothing is.
  return db().transaction(async (tx) => {
    await lockPhone(tx, phone);
    const same = await earlierOrder(tx, phone, check.ref);
    if (same) return same;

    const [sent] = await tx.query<{ waiting: number; recent: number }>(
      `select count(*) filter (where status = 'pending')::int as waiting,
              count(*) filter (where created_at > now() - interval '1 hour')::int as recent
       from public.orders where phone = $1`,
      [phone],
    );
    if (sent!.waiting >= MAX_WAITING) {
      fail(`You already have ${MAX_WAITING} orders waiting. We will confirm them by phone first.`);
    }
    if (sent!.recent >= 5) fail("Too many orders from this number. Please try again later.");

    const lines = await checkCart(tx, items);
    const { categories, settings } = await readPricing(tx);
    const price = quote(lines, categories, settings);
    if (check.total !== undefined && check.total !== price.total) fail(priceChanged);

    const [order] = await tx.query<{ id: string; order_no: number }>(
      `insert into public.orders
         (customer_name, phone, city, address, notes, client_ref, subtotal, discount, delivery, total)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       returning id, order_no::int as order_no`,
      [
        name,
        phone,
        city,
        address,
        notes,
        check.ref?.slice(0, 64) || null,
        price.subtotal,
        price.discount,
        price.delivery,
        price.total,
      ],
    );
    const bought = lines.map((l) => ({
      product_id: l.product.id,
      name: l.product.name,
      price: l.product.price,
      size: l.size,
      color: l.color,
      quantity: l.quantity,
    }));
    await insertItems(tx, order!.id, bought);
    await moveStock(tx, bought, -1);
    return order!.order_no;
  });
}

/** What the customer may see: no address and no private notes. */
export const trackOrder = (orderNo: number, rawPhone: string) =>
  findByPhone<TrackedOrder>(rawPhone, async (phone) => {
    const [order] = await db().query<TrackedOrder>(
      `select order_no::int as order_no, status, total, courier, tracking, history
       from public.orders where order_no = $1 and phone = $2`,
      [orderNo, phone],
    );
    return order;
  });

const orderWithItems = `
  select to_jsonb(o) || jsonb_build_object('order_items', coalesce(
    (select jsonb_agg(to_jsonb(i) - 'order_id' order by i.id)
     from public.order_items i where i.order_id = o.id), '[]')) as row
  from public.orders o`;

export async function listOrders(): Promise<Order[]> {
  const rows = await db().query<{ row: Order }>(
    `${orderWithItems} order by o.created_at desc, o.id`,
  );
  return rows.map((r) => r.row);
}

export async function setOrderStatus(id: string, status: OrderStatus) {
  await db().transaction(async (tx) => {
    const [order] = await tx.query<{ status: OrderStatus }>(
      "select status from public.orders where id = $1 for update",
      [id],
    );
    if (!order || !nextStatuses[order.status].includes(status)) {
      fail("That status change is not allowed.");
    }
    await tx.query(
      `update public.orders
       set status = $2::text,
           history = history || jsonb_build_object('status', $2::text, 'at', now())
       where id = $1`,
      [id, status],
    );
    // Cancelled and returned orders put their pieces back.
    if (status === "cancelled" || status === "returned") {
      const items = await tx.query<Item>(
        "select product_id, size, color, quantity from public.order_items where order_id = $1",
        [id],
      );
      await lockProducts(
        tx,
        items.map((i) => i.product_id),
      );
      await moveStock(tx, items, 1);
    }
  });
}

/** Payment, courier, tracking number and private note. */
export async function updateOrder(id: string, changes: OrderChanges) {
  await changeOne(
    `update public.orders
     set payment_status = coalesce($2, payment_status), courier = coalesce($3, courier),
         tracking = coalesce($4, tracking), admin_note = coalesce($5, admin_note)
     where id = $1`,
    [
      id,
      changes.payment_status ?? null,
      changes.courier ?? null,
      changes.tracking ?? null,
      changes.admin_note ?? null,
    ],
    "That order no longer exists.",
  );
}

/** Only cancelled orders can be deleted, so real business is never lost by a slip. */
export const removeOrder = (id: string) =>
  changeOne(
    "delete from public.orders where id = $1 and status = 'cancelled'",
    [id],
    "Only a cancelled order can be deleted.",
  );

const today = () =>
  new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });

/**
 * The shop writes down an order (WhatsApp, phone, in person) when `target` is null, or changes
 * one that has not been sent yet. Returns the order number.
 */
export async function saveOrder(
  target: { id: string; revision: number } | null,
  { customer, items, delivery, ref }: OrderInput,
) {
  const { name, phone, city, address, notes } = checkCustomer(customer);
  if (!Number.isInteger(delivery) || delivery < 0 || delivery > MAX_DELIVERY) {
    fail("Please check the delivery charge.");
  }
  if (!items.length || items.length > 30) fail("Please add between 1 and 30 items.");
  const badQuantity = (n: number) => !Number.isInteger(n) || n < 1 || n > MAX_ADMIN_QUANTITY;
  if (items.some((l) => badQuantity(l.quantity))) {
    fail(`Quantity must be between 1 and ${MAX_ADMIN_QUANTITY}.`);
  }

  return db().transaction(async (tx) => {
    let order: Order | null = null;
    if (target) {
      await tx.query("select id from public.orders where id = $1 for update", [target.id]);
      const [found] = await tx.query<{ row: Order }>(`${orderWithItems} where o.id = $1`, [
        target.id,
      ]);
      order = found?.row ?? fail("That order no longer exists.");
      if (!editableStatuses.includes(order.status)) {
        fail("An order can only be changed before it is sent.");
      }
      if ((order.revision ?? 0) !== target.revision) {
        fail("Someone else changed this order. Please open it again.");
      }
    } else {
      await lockPhone(tx, phone);
      const same = await earlierOrder(tx, phone, ref);
      if (same) return same;
    }

    const before = order?.order_items ?? [];
    const ids = items.flatMap((l) => l.itemId ?? []);
    if (new Set(ids).size !== ids.length || ids.some((id) => !before.some((i) => i.id === id))) {
      fail("Someone else changed this order. Please open it again.");
    }
    const pricing = await readPricing(tx);
    const shop = { products: await readProducts(tx), ...pricing };
    const totals = orderTotals(items, order, shop, delivery);
    // Nothing about the items changed: leave prices, discount and stock alone.
    const itemsChanged = !order || !sameItems(items, before);

    const written: Omit<Item, "id">[] = [];
    if (itemsChanged) {
      await lockProducts(tx, [
        ...before.map((i) => i.product_id),
        ...items.map((l) => l.productId),
      ]);
      await moveStock(tx, before, 1);
      for (const priced of orderLines(items, before, shop.products)) {
        const { line, kept } = priced;
        // Read again: the pieces just put back are now part of the stock.
        const product = await lockProduct(tx, priced.product?.id ?? null);
        const unchanged = kept?.size === line.size && kept?.color === line.color;
        if (!kept && !product?.inStock) fail("That product is not available for sale.");
        const valid = !!product && hasVariant(product, line.size, line.color);
        // An item left as it was may have a size or colour the shop has since dropped.
        if (!valid && !unchanged) {
          fail(`Please choose the size and colour of ${priced.name} again.`);
        }
        const item = {
          product_id: product?.id ?? null,
          name: priced.name,
          price: priced.price,
          size: line.size,
          color: line.color,
          quantity: line.quantity,
        };
        if (valid && product.stock) {
          const left = product.stock[variantKey(line.size, line.color)] ?? 0;
          if (line.quantity > left) {
            fail(`Only ${left} of ${priced.name} left in that size and colour.`);
          }
          await moveStock(tx, [item], -1);
        }
        written.push(item);
      }
    }

    const values = [
      name,
      phone,
      city,
      address,
      notes,
      totals.subtotal,
      totals.discount,
      totals.delivery,
      totals.total,
    ];
    if (!order) {
      const [created] = await tx.query<{ id: string; order_no: number }>(
        `insert into public.orders
           (customer_name, phone, city, address, notes, subtotal, discount, delivery, total,
            client_ref, status, history)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'confirmed',
                 jsonb_build_array(jsonb_build_object('status', 'confirmed', 'at', now())))
         returning id, order_no::int as order_no`,
        [...values, ref?.slice(0, 64) || null],
      );
      await insertItems(tx, created!.id, written);
      return created!.order_no;
    }

    // A changed total is written down, so there is a record of it.
    let note = order.admin_note;
    if (itemsChanged || delivery !== order.delivery) {
      const line = `Changed on ${today()}. Total was Rs. ${order.total}, now Rs. ${totals.total}.`;
      note = [note, line].filter(Boolean).join("\n");
    }
    await tx.query(
      `update public.orders
       set customer_name = $1, phone = $2, city = $3, address = $4, notes = $5, subtotal = $6,
           discount = $7, delivery = $8, total = $9, admin_note = $10, revision = revision + 1
       where id = $11`,
      [...values, note, order.id],
    );
    if (itemsChanged) {
      await tx.query("delete from public.order_items where order_id = $1", [order.id]);
      await insertItems(tx, order.id, written);
    }
    return order.order_no;
  });
}
