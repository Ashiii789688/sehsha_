import { withDefaults } from "@/shared/data/content";
import { localDate } from "@/shared/lib/date";
import { orderLines, orderTotals, sameItems } from "@/shared/lib/order-edit";
import {
  MAX_ADMIN_QUANTITY,
  MAX_DELIVERY,
  MAX_PIECES,
  MAX_PRICE,
  MAX_QUANTITY,
  MAX_WAITING,
} from "@/shared/lib/limits";
import { normalPhone } from "@/shared/lib/phone";
import { productProblem } from "@/shared/lib/product-rules";
import { available, hasVariant, quote, variantKey } from "@/shared/lib/pricing";
import { mergeStock, renameStock } from "@/shared/lib/stock";
import { userError } from "./errors";
import { sampleData, type MockDatabase } from "./mock-data";
import {
  editableStatuses,
  nextStatuses,
  priceChanged,
  type AdminUser,
  type Backend,
  type CustomerQuery,
  type Message,
  type NewQuery,
  type Order,
  type OrderInput,
  type OrderLine,
} from "./types";

// A stand-in server that keeps everything in this browser's localStorage.
// It is for building and demonstrating the site: it gives no real security, and each
// browser has its own separate data.

/** Shown on the login screen. Not a secret: mock data is visible to whoever holds the browser. */
export const MOCK_LOGIN = { email: "admin@sehsha.test", password: "demo1234" };

const DATA_KEY = "sehsha.mock.v2"; // raise when the data shape changes
const SESSION_KEY = "sehsha.mock.admin";
const inBrowser = () => typeof window !== "undefined";

const samePhoneSpelling = <T extends { phone: string }>(rows: T[]) =>
  rows.map((row) => ({ ...row, phone: normalPhone(row.phone) || row.phone }));

function load(): MockDatabase {
  if (!inBrowser()) return sampleData(); // server rendering has no localStorage
  try {
    const saved = JSON.parse(localStorage.getItem(DATA_KEY) ?? "null") as MockDatabase | null;
    if (saved?.products && saved.categories && saved.orders) {
      // Data saved by an earlier version keeps everything and gains what is new.
      return {
        ...saved,
        orders: samePhoneSpelling(saved.orders),
        requests: samePhoneSpelling(saved.requests),
        queries: samePhoneSpelling(saved.queries ?? sampleData().queries),
        content: withDefaults(saved.content),
      };
    }
  } catch {
    // Damaged data: start again from the samples.
  }
  return sampleData();
}

function change<T>(edit: (db: MockDatabase) => T): T {
  const db = load();
  const result = edit(db);
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(db));
  } catch {
    throw userError("Browser storage is full. Use 'Reset sample data' in the admin panel.");
  }
  return result;
}

export function resetMockData() {
  localStorage.removeItem(DATA_KEY);
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const nextNumber = (numbers: number[], start: number) => Math.max(start - 1, ...numbers) + 1;

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(userError("Could not read that image."));
    reader.readAsDataURL(blob);
  });

const listeners = new Set<(user: AdminUser | null) => void>();
const currentUser = () => (localStorage.getItem(SESSION_KEY) ? { email: MOCK_LOGIN.email } : null);
const announce = () => listeners.forEach((listener) => listener(currentUser()));

function phoneOrThrow(raw: string) {
  const phone = normalPhone(raw);
  if (!phone) throw userError("Please enter a mobile number like 03XX XXXXXXX.");
  return phone;
}

function message(from: Message["from"], text: string): Message {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 1000) {
    throw userError("Please write a message of up to 1000 characters.");
  }
  return { from, text: trimmed, at: new Date().toISOString() };
}

/** Question numbers are random, so nobody can guess another customer's. */
function newQueryNo(db: MockDatabase): number {
  const number = 100000 + Math.floor(Math.random() * 900000);
  return db.queries.some((q) => q.query_no === number) ? newQueryNo(db) : number;
}

function addQuery(db: MockDatabase, from: Message["from"], input: NewQuery, phone: string) {
  const first = message(from, input.text);
  const query_no = newQueryNo(db);
  db.queries.unshift({
    id: newId(),
    query_no,
    customer_name: input.name,
    phone,
    about: input.about,
    messages: [first],
    status: from === "customer" ? "open" : "answered",
    created_at: first.at,
    updated_at: first.at,
  });
  return query_no;
}

function addMessage(query: CustomerQuery, from: Message["from"], text: string) {
  const next = message(from, text);
  query.messages.push(next);
  query.status = from === "customer" ? "open" : "answered";
  query.updated_at = next.at;
}

const findQuery = (db: MockDatabase, queryNo: number, phone: string) =>
  db.queries.find((q) => q.query_no === queryNo && q.phone === normalPhone(phone));

/** Takes pieces from counted stock (-1) or puts them back (+1). */
function moveStock(db: MockDatabase, items: Order["order_items"], direction: 1 | -1) {
  for (const item of items) {
    const product = db.products.find((p) => p.id === item.product_id);
    if (!product?.stock) continue;
    // A size or colour the product no longer has is not brought back.
    if (direction > 0 && !hasVariant(product, item.size, item.color)) continue;
    const key = variantKey(item.size, item.color);
    product.stock = {
      ...product.stock,
      [key]: (product.stock[key] ?? 0) + direction * item.quantity,
    };
  }
}

/** Adds up repeated lines and checks each against the catalogue, like the real database. */
function checkLines(db: MockDatabase, items: OrderLine[]) {
  const merged = new Map<string, OrderLine>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw userError(`Quantity must be between 1 and ${MAX_QUANTITY}.`);
    }
    const key = `${item.productId}|${item.size}|${item.color}`;
    const earlier = merged.get(key)?.quantity ?? 0;
    merged.set(key, { ...item, quantity: earlier + item.quantity });
  }
  const lines = [...merged.values()].map((item) => {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product?.inStock) throw userError("An item in your cart is no longer available.");
    if (!hasVariant(product, item.size, item.color)) {
      throw userError(`Please choose the size and colour of ${product.name} again.`);
    }
    if (item.quantity > MAX_QUANTITY) {
      throw userError(`Quantity must be between 1 and ${MAX_QUANTITY}.`);
    }
    const left = available(product, item.size, item.color);
    if (item.quantity > left) {
      throw userError(`Only ${left} of ${product.name} left in that size and colour.`);
    }
    return { ...item, product };
  });
  if (!lines.length) throw userError("Your cart is empty.");
  if (lines.reduce((n, l) => n + l.quantity, 0) > MAX_PIECES) {
    throw userError(`An order can hold up to ${MAX_PIECES} pieces. For more, please ask us.`);
  }
  return lines;
}

/** Writes down or changes an order for the shop, like the database function save_order. */
function writeOrder(
  db: MockDatabase,
  target: { id: string; revision: number } | null,
  { customer, items, delivery, ref }: OrderInput,
): number {
  if (customer.name.trim().length < 2) throw userError("Please enter the customer's name.");
  const phone = phoneOrThrow(customer.phone);
  if (customer.city.trim().length < 2) throw userError("Please enter the city.");
  if (customer.address.trim().length < 8) throw userError("Please enter the full address.");
  if (!Number.isInteger(delivery) || delivery < 0 || delivery > MAX_DELIVERY) {
    throw userError("Please check the delivery charge.");
  }
  if (!items.length || items.length > 30) throw userError("Please add between 1 and 30 items.");
  if (items.some((l) => !Number.isInteger(l.quantity) || l.quantity < 1)) {
    throw userError(`Quantity must be between 1 and ${MAX_ADMIN_QUANTITY}.`);
  }
  if (items.some((l) => l.quantity > MAX_ADMIN_QUANTITY)) {
    throw userError(`Quantity must be between 1 and ${MAX_ADMIN_QUANTITY}.`);
  }

  let order = null as Order | null;
  if (target) {
    order = db.orders.find((o) => o.id === target.id) ?? null;
    if (!order) throw userError("That order no longer exists.");
    if (!editableStatuses.includes(order.status)) {
      throw userError("An order can only be changed before it is sent.");
    }
    if ((order.revision ?? 0) !== target.revision) {
      throw userError("Someone else changed this order. Please open it again.");
    }
  } else {
    const same = ref && db.orders.find((o) => o.client_ref === ref && o.phone === phone);
    if (same) return same.order_no;
  }

  const before = order?.order_items ?? [];
  const ids = items.flatMap((l) => l.itemId ?? []);
  if (new Set(ids).size !== ids.length || ids.some((id) => !before.some((i) => i.id === id))) {
    throw userError("Someone else changed this order. Please open it again.");
  }
  const totals = orderTotals(items, order, db, delivery);
  let order_items = before;

  if (!order || !sameItems(items, before)) {
    moveStock(db, before, 1);
    let nextId = Math.max(0, ...before.map((i) => i.id));
    order_items = orderLines(items, before, db.products).map((p) => {
      const { line, kept, product } = p;
      const unchanged = kept?.size === line.size && kept?.color === line.color;
      if (!kept && !product?.inStock) throw userError("That product is not available for sale.");
      const valid = !!product && hasVariant(product, line.size, line.color);
      // An item left as it was may have a size or colour the shop has since dropped.
      if (!valid && !unchanged) {
        throw userError(`Please choose the size and colour of ${p.name} again.`);
      }
      const item = {
        id: ++nextId,
        product_id: product?.id ?? null,
        name: p.name,
        price: p.price,
        size: line.size,
        color: line.color,
        quantity: line.quantity,
      };
      if (valid && product.stock) {
        const left = product.stock[variantKey(line.size, line.color)] ?? 0;
        if (line.quantity > left) {
          throw userError(`Only ${left} of ${p.name} left in that size and colour.`);
        }
        moveStock(db, [item], -1);
      }
      return item;
    });
  }

  const values = {
    customer_name: customer.name.trim(),
    phone,
    city: customer.city.trim(),
    address: customer.address.trim(),
    notes: customer.notes.trim(),
    ...totals,
    order_items,
  };
  const now = new Date().toISOString();
  if (order) {
    // A changed total is written down, so there is a record of it.
    if (!sameItems(items, before) || delivery !== order.delivery) {
      const line = `Changed on ${formatDay(now)}. Total was Rs. ${order.total}, now Rs. ${totals.total}.`;
      order.admin_note = [order.admin_note, line].filter(Boolean).join("\n");
    }
    Object.assign(order, values, { revision: (order.revision ?? 0) + 1 });
    return order.order_no;
  }
  const order_no = nextNumber(
    db.orders.map((o) => o.order_no),
    1001,
  );
  db.orders.unshift({
    ...values,
    id: newId(),
    order_no,
    client_ref: ref ?? null,
    revision: 0,
    status: "confirmed",
    payment_status: "unpaid",
    courier: "",
    tracking: "",
    admin_note: "",
    history: [{ status: "confirmed", at: now }],
    created_at: now,
  });
  return order_no;
}

const formatDay = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const mockBackend: Backend = {
  async fetchCatalog() {
    const { products, categories, settings, content } = load();
    return { products, categories, settings, content };
  },

  async placeOrder(customer, items, check = {}) {
    const phone = phoneOrThrow(customer.phone);
    return change((db) => {
      // The same checkout sent twice (a retry on a weak connection) is one order.
      const same =
        check.ref && db.orders.find((o) => o.client_ref === check.ref && o.phone === phone);
      if (same) return same.order_no;

      const waiting = db.orders.filter((o) => o.phone === phone && o.status === "pending");
      if (waiting.length >= MAX_WAITING) {
        throw userError(
          `You already have ${MAX_WAITING} orders waiting. We will confirm them by phone first.`,
        );
      }

      // Prices and stock come from the catalogue, not the caller.
      const lines = checkLines(db, items);
      const { subtotal, discount, delivery, total } = quote(lines, db.categories, db.settings);
      if (check.total !== undefined && check.total !== total) throw userError(priceChanged);

      const order_items = lines.map((l, index) => ({
        id: index + 1,
        product_id: l.product.id,
        name: l.product.name,
        price: l.product.price,
        size: l.size,
        color: l.color,
        quantity: l.quantity,
      }));
      moveStock(db, order_items, -1);

      const order_no = nextNumber(
        db.orders.map((o) => o.order_no),
        1001,
      );
      const now = new Date().toISOString();
      db.orders.unshift({
        id: newId(),
        order_no,
        client_ref: check.ref ?? null,
        customer_name: customer.name,
        phone,
        city: customer.city,
        address: customer.address,
        notes: customer.notes,
        subtotal,
        discount,
        delivery,
        total,
        status: "pending",
        payment_status: "unpaid",
        courier: "",
        tracking: "",
        admin_note: "",
        history: [{ status: "pending", at: now }],
        created_at: now,
        order_items,
      });
      return order_no;
    });
  },

  async trackOrder(orderNo, phone) {
    const number = normalPhone(phone);
    const found = load().orders.find((o) => o.order_no === orderNo && o.phone === number);
    if (!found) return null;
    const { order_no, status, total, courier, tracking, history } = found;
    return { order_no, status, total, courier, tracking, history };
  },

  async submitCustomRequest({ name, neededBy, ...request }, photo) {
    const phone = phoneOrThrow(request.phone);
    if (neededBy && neededBy < localDate()) {
      throw userError("The date you need it by is in the past.");
    }
    const reference_path = photo ? await toDataUrl(photo) : null;
    return change((db) => {
      const request_no = nextNumber(
        db.requests.map((r) => r.request_no),
        501,
      );
      db.requests.unshift({
        ...request,
        phone,
        id: newId(),
        request_no,
        customer_name: name,
        needed_by: neededBy || null,
        reference_path,
        status: "new",
        quoted_price: null,
        admin_note: "",
        created_at: new Date().toISOString(),
      });
      return request_no;
    });
  },

  async trackRequest(requestNo, phone) {
    const number = normalPhone(phone);
    const found = load().requests.find((r) => r.request_no === requestNo && r.phone === number);
    if (!found) return null;
    const { request_no, garment, fabric, color, status, needed_by, quoted_price } = found;
    // A price still being worked out is not shown.
    const price = status === "new" || status === "cancelled" ? null : quoted_price;
    return { request_no, garment, fabric, color, status, needed_by, price };
  },

  async subscribe(email) {
    change((db) => {
      const address = email.trim().toLowerCase();
      if (db.subscribers.some((s) => s.email === address)) return;
      db.subscribers.unshift({ email: address, created_at: new Date().toISOString() });
    });
  },

  async askQuery(input) {
    const phone = phoneOrThrow(input.phone);
    return change((db) => {
      const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
      const recent = db.queries.filter((q) => q.phone === phone && q.created_at > hourAgo);
      if (recent.length >= 5) {
        throw userError("Too many questions from this number. Please try again later.");
      }
      return addQuery(db, "customer", input, phone);
    });
  },

  async trackQuery(queryNo, phone) {
    const found = findQuery(load(), queryNo, phone);
    if (!found) return null;
    const { query_no, about, status, messages } = found;
    return { query_no, about, status, messages };
  },

  async replyToQuery(queryNo, phone, text) {
    change((db) => {
      const query = findQuery(db, queryNo, phone);
      if (!query) throw userError("No question matches that number and phone.");
      if (query.messages.length >= 50) {
        throw userError("This conversation is full. Please ask a new question.");
      }
      addMessage(query, "customer", text);
    });
  },

  onAuthChange(listener) {
    listeners.add(listener);
    listener(currentUser());
    return () => listeners.delete(listener);
  },

  async signIn(email, password) {
    if (email.trim().toLowerCase() !== MOCK_LOGIN.email || password !== MOCK_LOGIN.password) {
      throw userError("Wrong email or password.");
    }
    localStorage.setItem(SESSION_KEY, "1");
    announce();
  },

  async signOut() {
    localStorage.removeItem(SESSION_KEY);
    announce();
  },

  async isAdmin() {
    return currentUser() !== null;
  },

  async getStats() {
    const db = load();
    const delivered = db.orders.filter((o) => o.status === "delivered");
    const sum = (rows: Order[]) => rows.reduce((total, o) => total + o.total, 0);
    return {
      orders: db.orders.length,
      pending: db.orders.filter((o) => o.status === "pending").length,
      sales:
        sum(delivered.filter((o) => o.payment_status !== "refunded")) +
        db.requests
          .filter((r) => r.status === "delivered")
          .reduce((total, r) => total + (r.quoted_price ?? 0), 0),
      unpaid: sum(delivered.filter((o) => o.payment_status === "unpaid")),
      newRequests: db.requests.filter((r) => r.status === "new").length,
      openQueries: db.queries.filter((q) => q.status === "open").length,
      products: db.products.length,
      subscribers: db.subscribers.length,
    };
  },

  async listOrders() {
    return load().orders;
  },

  async setOrderStatus(id, status) {
    change((db) => {
      const order = db.orders.find((o) => o.id === id);
      if (!order || !nextStatuses[order.status].includes(status)) {
        throw userError("That status change is not allowed.");
      }
      order.status = status;
      order.history.push({ status, at: new Date().toISOString() });
      if (status === "cancelled" || status === "returned") moveStock(db, order.order_items, 1);
    });
  },

  async updateOrder(id, changes) {
    change((db) => {
      db.orders = db.orders.map((o) => (o.id === id ? { ...o, ...changes } : o));
    });
  },

  async saveOrder(target, order) {
    // change() saves only if nothing throws, so a refused order alters nothing.
    return change((db) => writeOrder(db, target, order));
  },

  async removeOrder(id) {
    change((db) => {
      if (db.orders.find((o) => o.id === id)?.status !== "cancelled") {
        throw userError("Only a cancelled order can be deleted.");
      }
      db.orders = db.orders.filter((o) => o.id !== id);
    });
  },

  async listRequests() {
    return load().requests;
  },

  async updateRequest(id, changes) {
    if ((changes.quoted_price ?? 0) > MAX_PRICE) throw userError("That price is too high.");
    change((db) => {
      db.requests = db.requests.map((r) => (r.id === id ? { ...r, ...changes } : r));
    });
  },

  async removeRequest(id) {
    change((db) => {
      if (db.requests.find((r) => r.id === id)?.status !== "cancelled") {
        throw userError("Only a cancelled request can be deleted.");
      }
      db.requests = db.requests.filter((r) => r.id !== id);
    });
  },

  async referencePhotoUrl(path) {
    return path; // mock photos are stored as data URLs
  },

  async listQueries() {
    return [...load().queries].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  },

  async messageCustomer(input) {
    return change((db) => addQuery(db, "shop", input, normalPhone(input.phone) || input.phone));
  },

  async replyAsShop(id, text) {
    change((db) => {
      const query = db.queries.find((q) => q.id === id);
      if (!query) throw userError("That conversation no longer exists.");
      addMessage(query, "shop", text);
    });
  },

  async setQueryStatus(id, status) {
    change((db) => {
      db.queries = db.queries.map((q) => (q.id === id ? { ...q, status } : q));
    });
  },

  async removeQuery(id) {
    change((db) => {
      if (db.queries.find((q) => q.id === id)?.status !== "closed") {
        throw userError("Close the conversation before deleting it.");
      }
      db.queries = db.queries.filter((q) => q.id !== id);
    });
  },

  async listSubscribers() {
    return load().subscribers;
  },

  async removeSubscriber(email) {
    change((db) => {
      db.subscribers = db.subscribers.filter((s) => s.email !== email);
    });
  },

  async saveProduct(id, values, photo, openedStock, renames = []) {
    const problem = productProblem(values);
    if (problem) throw userError(problem);
    const image = photo ? await toDataUrl(photo) : values.image;
    change((db) => {
      if (!id) {
        db.products.push({ ...values, image, id: newId() });
        return;
      }
      const old = db.products.find((p) => p.id === id);
      if (!old) throw userError("That product has been deleted.");
      const stock =
        openedStock === undefined
          ? values.stock
          : mergeStock(
              renameStock(old.stock, renames),
              renameStock(openedStock, renames),
              values.stock,
            );
      // Orders that can still be sent or returned follow the new colour name.
      const renamed = new Map(renames.map((r) => [r.from, r.to]));
      for (const order of db.orders) {
        if (order.status === "cancelled" || order.status === "returned") continue;
        for (const item of order.order_items) {
          if (item.product_id === id) item.color = renamed.get(item.color) ?? item.color;
        }
      }
      db.products = db.products.map((p) => (p.id === id ? { ...values, image, stock, id } : p));
    });
  },

  async removeProduct(id) {
    change((db) => {
      db.products = db.products.filter((p) => p.id !== id);
    });
  },

  async saveCategory(id, values) {
    change((db) => {
      const name = values.name.trim().toLowerCase();
      const twin = db.categories.some(
        (c) => c.id !== id && c.parentId === values.parentId && c.name.toLowerCase() === name,
      );
      if (twin) throw userError("A category with that name already exists.");
      if (id) db.categories = db.categories.map((c) => (c.id === id ? { ...values, id } : c));
      else db.categories.push({ ...values, id: newId() });
    });
  },

  async removeCategory(id) {
    change((db) => {
      const used =
        db.products.some((p) => p.category === id) || db.categories.some((c) => c.parentId === id);
      if (used) throw userError("Move or delete its products and subcategories first.");
      db.categories = db.categories.filter((c) => c.id !== id);
    });
  },

  async saveContent(changes) {
    change((db) => {
      db.content = { ...db.content, ...changes };
    });
  },

  async uploadImage(photo) {
    return toDataUrl(photo);
  },

  async saveSettings(settings) {
    if (settings.deliveryCharge > MAX_DELIVERY)
      throw userError("That delivery charge is too high.");
    change((db) => {
      db.settings = settings;
    });
  },
};
