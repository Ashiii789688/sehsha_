import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category } from "@/shared/data/categories";
import { withDefaults, type SiteContent } from "@/shared/data/content";
import type { Product } from "@/shared/data/products";
import { defaultSettings } from "@/shared/lib/pricing";
import { randomName } from "@/shared/lib/image";
import { userError } from "./errors";
import type {
  Backend,
  CustomerQuery,
  CustomRequest,
  Order,
  ProductInput,
  Stats,
  Subscriber,
  TrackedOrder,
  TrackedQuery,
  TrackedRequest,
} from "./types";

// The real database. Its tables, access rules and functions are in supabase/schema.sql.

interface ProductRow {
  id: string;
  name: string;
  category_id: string;
  price: number;
  old_price: number | null;
  badge: Product["badge"];
  colors: Product["colors"];
  sizes: string[];
  fabric: string | null;
  image_url: string;
  description: string;
  in_stock: boolean;
  stock: Product["stock"];
}

interface CategoryRow {
  id: string;
  name: string;
  parent_id: string | null;
  slot: Category["slot"];
  sort: number;
}

const toProduct = (r: ProductRow): Product => ({
  id: r.id,
  name: r.name,
  category: r.category_id,
  price: r.price,
  oldPrice: r.old_price,
  badge: r.badge,
  colors: r.colors,
  sizes: r.sizes,
  fabric: r.fabric,
  image: r.image_url,
  description: r.description,
  inStock: r.in_stock,
  stock: r.stock,
});

const toRow = ({ oldPrice, image, inStock, category, ...rest }: ProductInput) => ({
  ...rest,
  category_id: category,
  old_price: oldPrice,
  image_url: image,
  in_stock: inStock,
});

/** Throws the request's error, otherwise returns its data. */
function unwrap<T>({ data, error }: { data: T; error: unknown }): T {
  if (error) throw error;
  return data;
}

/** Access rules make a forbidden change match no rows instead of failing. */
function expectChange(rows: unknown[] | null) {
  if (!rows?.length) throw userError("Nothing was changed. Please sign in again.");
}

/** The database returns a limited number of rows at a time, so long lists come in pages. */
async function allRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
) {
  const rows: T[] = [];
  for (;;) {
    const next = unwrap(await page(rows.length, rows.length + 999)) as T[];
    if (!next.length) return rows;
    rows.push(...next);
  }
}

export function createSupabaseBackend(db: SupabaseClient): Backend {
  const list = <T>(table: string, columns = "*", newest = "created_at") =>
    allRows<T>((from, to) =>
      db
        .from(table)
        .select(columns)
        .order(newest, { ascending: false })
        .order(table === "subscribers" ? "email" : "id")
        .range(from, to),
    );

  const upload = async (bucket: string, photo: Blob) => {
    const path = randomName();
    unwrap(
      await db.storage
        .from(bucket)
        .upload(path, photo, { contentType: "image/jpeg", cacheControl: "31536000" }),
    );
    return path;
  };

  const remove = async (table: string, id: string) =>
    expectChange(unwrap(await db.from(table).delete().eq("id", id).select("id")));

  return {
    async fetchCatalog() {
      const [products, categories, settings] = await Promise.all([
        allRows<ProductRow>((from, to) =>
          db.from("products").select("*").order("created_at").order("id").range(from, to),
        ),
        db.from("categories").select("*"),
        db.from("settings").select("*").maybeSingle(),
      ]);
      const row = unwrap(settings) as {
        delivery_charge: number;
        look_discount: number;
        content: Partial<SiteContent>;
      } | null;
      return {
        products: products.map(toProduct),
        categories: (unwrap(categories) as CategoryRow[]).map(({ parent_id, ...c }) => ({
          ...c,
          parentId: parent_id,
        })),
        settings: row
          ? { deliveryCharge: row.delivery_charge, lookDiscount: row.look_discount }
          : defaultSettings,
        content: withDefaults(row?.content),
      };
    },

    async placeOrder(customer, items, check = {}) {
      return unwrap(
        await db.rpc("place_order", {
          customer,
          items,
          expected_total: check.total ?? null,
          client_ref: check.ref ?? null,
        }),
      ) as number;
    },

    async trackOrder(orderNo, phone) {
      return unwrap(
        await db.rpc("track_order", { order_number: orderNo, phone_number: phone }),
      ) as TrackedOrder | null;
    },

    async submitCustomRequest(request, photo) {
      const referencePath = photo ? await upload("custom-references", photo) : "";
      return unwrap(
        await db.rpc("submit_custom_request", { request: { ...request, referencePath } }),
      ) as number;
    },

    async trackRequest(requestNo, phone) {
      return unwrap(
        await db.rpc("track_request", { request_number: requestNo, phone_number: phone }),
      ) as TrackedRequest | null;
    },

    async saveOrder(target, { customer, items, delivery, ref }) {
      return unwrap(
        await db.rpc("save_order", {
          target: target?.id ?? null,
          revision: target?.revision ?? 0,
          customer,
          items,
          delivery,
          client_ref: ref ?? null,
        }),
      ) as number;
    },

    async subscribe(email) {
      unwrap(await db.rpc("subscribe", { email }));
    },

    async askQuery(query) {
      return unwrap(await db.rpc("ask_query", { query })) as number;
    },

    async trackQuery(queryNo, phone) {
      return unwrap(
        await db.rpc("track_query", { query_number: queryNo, phone_number: phone }),
      ) as TrackedQuery | null;
    },

    async replyToQuery(queryNo, phone, text) {
      const sent = unwrap(
        await db.rpc("reply_to_query", {
          query_number: queryNo,
          phone_number: phone,
          message: text,
        }),
      );
      if (!sent) throw userError("No question matches that number and phone.");
    },

    onAuthChange(listener) {
      const { data } = db.auth.onAuthStateChange((_event, session) =>
        listener(session ? { email: session.user.email ?? "" } : null),
      );
      return () => data.subscription.unsubscribe();
    },

    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw userError(error.message);
    },

    async signOut() {
      await db.auth.signOut();
    },

    async isAdmin() {
      return unwrap(await db.rpc("is_admin")) === true;
    },

    async getStats() {
      return unwrap(await db.rpc("shop_stats")) as Stats;
    },

    listOrders: () => list<Order>("orders", "*, order_items(*)"),

    async setOrderStatus(id, status) {
      unwrap(await db.rpc("set_order_status", { order_id: id, new_status: status }));
    },

    async updateOrder(id, changes) {
      expectChange(unwrap(await db.from("orders").update(changes).eq("id", id).select("id")));
    },

    removeOrder: (id) => remove("orders", id),

    listRequests: () => list<CustomRequest>("custom_requests"),

    async updateRequest(id, changes) {
      expectChange(
        unwrap(await db.from("custom_requests").update(changes).eq("id", id).select("id")),
      );
    },

    removeRequest: (id) => remove("custom_requests", id),

    // Reference photos are private, so each view uses a link that expires.
    async referencePhotoUrl(path) {
      const data = unwrap(await db.storage.from("custom-references").createSignedUrl(path, 5 * 60));
      return data!.signedUrl;
    },

    listQueries: () => list<CustomerQuery>("customer_queries", "*", "updated_at"),

    async messageCustomer(query) {
      return unwrap(await db.rpc("message_customer", { query })) as number;
    },

    async replyAsShop(id, text) {
      unwrap(await db.rpc("reply_as_shop", { query_id: id, message: text }));
    },

    async setQueryStatus(id, status) {
      expectChange(
        unwrap(await db.from("customer_queries").update({ status }).eq("id", id).select("id")),
      );
    },

    removeQuery: (id) => remove("customer_queries", id),

    listSubscribers: () => list<Subscriber>("subscribers"),

    async removeSubscriber(email) {
      expectChange(
        unwrap(await db.from("subscribers").delete().eq("email", email).select("email")),
      );
    },

    async saveProduct(id, values, photo, openedStock, renames = []) {
      let { image } = values;
      if (photo) image = await this.uploadImage(photo);
      const row = toRow({ ...values, image });
      const saved = (result: { data: unknown[] | null; error: { code?: string } | null }) => {
        // 23503 = the chosen category is gone
        if (result.error?.code === "23503") {
          throw userError("That category no longer exists. Please choose another.");
        }
        expectChange(unwrap(result));
      };
      if (!id) {
        saved(await db.from("products").insert(row).select("id"));
        return;
      }
      // Stock is saved separately, so pieces sold while the form was open are not restored.
      const { stock, ...rest } = row;
      saved(await db.from("products").update(rest).eq("id", id).select("id"));
      if (!renames.length && JSON.stringify(openedStock) === JSON.stringify(stock)) return;
      unwrap(
        await db.rpc("save_stock", {
          product_id: id,
          opened: openedStock ?? null,
          edited: stock,
          renames,
        }),
      );
    },

    removeProduct: (id) => remove("products", id),

    async saveCategory(id, { parentId, ...values }) {
      const row = { ...values, parent_id: parentId };
      const query = id
        ? db.from("categories").update(row).eq("id", id)
        : db.from("categories").insert(row);
      const { data, error } = await query.select("id");
      // 23505 = the name is taken
      if (error?.code === "23505") throw userError("A category with that name already exists.");
      if (error) throw error;
      expectChange(data);
    },

    async removeCategory(id) {
      const { data, error } = await db.from("categories").delete().eq("id", id).select("id");
      // 23503 = something still points at it
      if (error?.code === "23503") {
        throw userError("Move or delete its products and subcategories first.");
      }
      if (error) throw error;
      expectChange(data);
    },

    async saveContent(changes) {
      unwrap(await db.rpc("save_content", { changes }));
    },

    async uploadImage(photo) {
      const path = await upload("product-images", photo);
      return db.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    },

    async saveSettings({ deliveryCharge, lookDiscount }) {
      const row = { delivery_charge: deliveryCharge, look_discount: lookDiscount };
      expectChange(unwrap(await db.from("settings").update(row).eq("id", 1).select("id")));
    },
  };
}
