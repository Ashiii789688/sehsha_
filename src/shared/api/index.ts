import { userError } from "./errors";
import type { AdminUser, Api } from "./types";

// Everything the screens ask the server for: each function calls one API route in
// src/app/api. The rules behind those routes are in src/server.

const listeners = new Set<(user: AdminUser | null) => void>();
const announce = (user: AdminUser | null) => listeners.forEach((listener) => listener(user));

async function call<T>(method: string, path: string, data?: unknown): Promise<T> {
  const form = data instanceof FormData;
  const response = await fetch(`/api/${path}`, {
    method,
    cache: "no-store",
    ...(data === undefined
      ? {}
      : form
        ? { body: data }
        : { body: JSON.stringify(data), headers: { "content-type": "application/json" } }),
  });
  const result = (await response.json().catch(() => null)) as unknown;
  if (response.ok) return result as T;
  // The sign-in has ended: show the login screen again.
  if (response.status === 401 && path.startsWith("admin/")) announce(null);
  const message = (result as { error?: string } | null)?.error;
  if (response.status < 500 && message) throw userError(message);
  throw new Error(`Request failed (${response.status})`);
}

const get = <T>(path: string) => call<T>("GET", path);
const post = <T>(path: string, data?: unknown) => call<T>("POST", path, data);
const put = <T>(path: string, data: unknown) => call<T>("PUT", path, data);
const patch = <T>(path: string, data: unknown) => call<T>("PATCH", path, data);
const del = <T>(path: string) => call<T>("DELETE", path);
const id = encodeURIComponent;

/** Fields travel as JSON in "data", the file in "photo". */
function withPhoto(data: unknown, photo: Blob | null) {
  const form = new FormData();
  form.append("data", JSON.stringify(data));
  if (photo) form.append("photo", photo, "photo.jpg");
  return form;
}

export const api: Api = {
  // shop
  fetchCatalog: () => get("catalog"),
  placeOrder: (customer, items, check = {}) => post("orders", { customer, items, check }),
  trackOrder: (number, phone) => post("orders/track", { number, phone }),
  submitCustomRequest: (request, photo) => post("requests", withPhoto(request, photo)),
  trackRequest: (number, phone) => post("requests/track", { number, phone }),
  subscribe: (email) => post("subscribers", { email }),
  askQuery: (query) => post("queries", query),
  trackQuery: (number, phone) => post("queries/track", { number, phone }),
  replyToQuery: (number, phone, text) => post("queries/reply", { number, phone, text }),

  // admin sign-in
  onAuthChange(listener) {
    listeners.add(listener);
    get<AdminUser | null>("auth/me").then(listener, () => listener(null));
    return () => listeners.delete(listener);
  },
  async signIn(email, password) {
    announce(await post<AdminUser>("auth/login", { email, password }));
  },
  async signOut() {
    await post("auth/logout");
    announce(null);
  },

  // admin data
  getStats: () => get("admin/stats"),
  listOrders: () => get("admin/orders"),
  setOrderStatus: (order, status) => post(`admin/orders/${id(order)}/status`, { status }),
  updateOrder: (order, changes) => patch(`admin/orders/${id(order)}`, changes),
  saveOrder: (target, order) =>
    target
      ? put(`admin/orders/${id(target.id)}`, { revision: target.revision, order })
      : post("admin/orders", order),
  removeOrder: (order) => del(`admin/orders/${id(order)}`),
  listRequests: () => get("admin/requests"),
  updateRequest: (request, changes) => patch(`admin/requests/${id(request)}`, changes),
  removeRequest: (request) => del(`admin/requests/${id(request)}`),
  referencePhotoUrl: (path) => get(`admin/requests/photo?path=${id(path)}`),
  listQueries: () => get("admin/queries"),
  messageCustomer: (query) => post("admin/queries", query),
  replyAsShop: (query, text) => post(`admin/queries/${id(query)}/reply`, { text }),
  setQueryStatus: (query, status) => patch(`admin/queries/${id(query)}`, { status }),
  removeQuery: (query) => del(`admin/queries/${id(query)}`),
  listSubscribers: () => get("admin/subscribers"),
  removeSubscriber: (email) => del(`admin/subscribers?email=${id(email)}`),
  saveProduct: (product, values, photo, openedStock, renames = []) => {
    const form = withPhoto({ values, openedStock, renames }, photo);
    return product ? put(`admin/products/${id(product)}`, form) : post("admin/products", form);
  },
  removeProduct: (product) => del(`admin/products/${id(product)}`),
  saveCategory: (category, values) =>
    category ? put(`admin/categories/${id(category)}`, values) : post("admin/categories", values),
  removeCategory: (category) => del(`admin/categories/${id(category)}`),
  saveSettings: (settings) => put("admin/settings", settings),
  saveContent: (changes) => patch("admin/content", changes),
  uploadImage(photo) {
    const form = new FormData();
    form.append("photo", photo, "photo.jpg");
    return post("admin/images", form);
  },
};
