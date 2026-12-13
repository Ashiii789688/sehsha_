import type { ColorRename } from "@/shared/lib/stock";
import type { Category } from "@/shared/data/categories";
import type { SiteContent } from "@/shared/data/content";
import type { Product } from "@/shared/data/products";
import type { Settings } from "@/shared/lib/pricing";

export const orderStatuses = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;
export const requestStatuses = [
  "new",
  "quoted",
  "confirmed",
  "stitching",
  "delivered",
  "cancelled",
] as const;
export const paymentStatuses = ["unpaid", "received", "refunded"] as const;

/** open = waiting for the shop to reply. */
export const queryStatuses = ["open", "answered", "closed"] as const;

export type OrderStatus = (typeof orderStatuses)[number];
export type QueryStatus = (typeof queryStatuses)[number];
export type RequestStatus = (typeof requestStatuses)[number];
export type PaymentStatus = (typeof paymentStatuses)[number];

/** The only status changes allowed. Cancelling or returning puts the stock back. */
export const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

/** Everything a shop page needs. */
export interface Catalog {
  products: Product[];
  categories: Category[];
  settings: Settings;
  content: SiteContent;
}

export interface Customer {
  name: string;
  phone: string;
  city: string;
  address: string;
  notes: string;
}

export interface OrderLine {
  productId: string;
  size: string;
  color: string;
  quantity: number;
}

/** What the checkout saw, so the order is refused rather than surprising the customer. */
export interface OrderCheck {
  total?: number;
  /** The same value when the same checkout is sent again. */
  ref?: string;
}

export const priceChanged =
  "The price or delivery charge changed while you were shopping. Please check the new total and try again.";

export interface StatusEvent {
  status: OrderStatus;
  at: string;
}

export interface Order {
  id: string;
  order_no: number;
  customer_name: string;
  phone: string;
  city: string;
  address: string;
  notes: string;
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  courier: string;
  tracking: string;
  admin_note: string;
  history: StatusEvent[];
  created_at: string;
  /** Goes up each time the shop changes the order. */
  revision?: number;
  /** Sent by the checkout so that a retry is not a second order. */
  client_ref?: string | null;
  order_items: {
    id: number;
    product_id: string | null;
    name: string;
    price: number;
    size: string;
    color: string;
    quantity: number;
  }[];
}

/** An order can be changed until it is sent. */
export const editableStatuses: OrderStatus[] = ["pending", "confirmed"];

/** `itemId` marks an item already on the order: it keeps the price it was ordered at. */
export interface EditLine extends OrderLine {
  itemId?: number;
}

/** An order the shop writes down or changes itself. */
export interface OrderInput {
  customer: Customer;
  items: EditLine[];
  delivery: number;
  /** For a new order: the same value when the same form is sent again. */
  ref?: string;
}

export type OrderChanges = Partial<
  Pick<Order, "payment_status" | "courier" | "tracking" | "admin_note">
>;

/** What a customer sees when tracking: no address or private notes. */
export type TrackedOrder = Pick<
  Order,
  "order_no" | "status" | "total" | "courier" | "tracking" | "history"
>;

export interface NewRequest {
  name: string;
  phone: string;
  city: string;
  garment: string;
  fabric: string;
  color: string;
  measurements: Record<string, number>;
  notes: string;
  neededBy: string;
}

export interface CustomRequest {
  id: string;
  request_no: number;
  customer_name: string;
  phone: string;
  city: string;
  garment: string;
  fabric: string;
  color: string;
  measurements: Record<string, number>;
  notes: string;
  needed_by: string | null;
  reference_path: string | null;
  status: RequestStatus;
  quoted_price: number | null;
  admin_note: string;
  created_at: string;
}

/** What a customer sees of their request. `price` is null until the shop has sent one. */
export type TrackedRequest = Pick<
  CustomRequest,
  "request_no" | "garment" | "fabric" | "color" | "status" | "needed_by"
> & { price: number | null };

/** The admin can also correct the details after talking to the customer. */
export type RequestChanges = Partial<
  Pick<
    CustomRequest,
    | "status"
    | "quoted_price"
    | "admin_note"
    | "garment"
    | "fabric"
    | "color"
    | "measurements"
    | "needed_by"
  >
>;

export interface Message {
  from: "customer" | "shop";
  text: string;
  at: string;
}

/** A question-and-answer conversation between one customer and the shop. */
export interface CustomerQuery {
  id: string;
  query_no: number;
  customer_name: string;
  phone: string;
  /** For example "Order #1001". Empty for a general question. */
  about: string;
  messages: Message[];
  status: QueryStatus;
  created_at: string;
  updated_at: string;
}

/** What the customer sees of their own conversation. */
export type TrackedQuery = Pick<CustomerQuery, "query_no" | "about" | "status" | "messages">;

export interface NewQuery {
  name: string;
  phone: string;
  about: string;
  text: string;
}

export interface Subscriber {
  email: string;
  created_at: string;
}

export interface Stats {
  orders: number;
  pending: number;
  /** Delivered orders (without refunds) plus delivered custom requests. */
  sales: number;
  /** Delivered orders whose money has not been received. */
  unpaid: number;
  newRequests: number;
  openQueries: number;
  products: number;
  subscribers: number;
}

export type ProductInput = Omit<Product, "id">;

export interface AdminUser {
  email: string;
}

/**
 * Everything the screens need from a server. `mock.ts` implements it with sample data in
 * the browser, `supabase.ts` with the real database. Screens never know which one is used.
 */
export interface Backend {
  // shop
  fetchCatalog(): Promise<Catalog>;
  placeOrder(customer: Customer, items: OrderLine[], check?: OrderCheck): Promise<number>;
  trackOrder(orderNo: number, phone: string): Promise<TrackedOrder | null>;
  submitCustomRequest(request: NewRequest, photo: Blob | null): Promise<number>;
  trackRequest(requestNo: number, phone: string): Promise<TrackedRequest | null>;
  subscribe(email: string): Promise<void>;
  /** Returns the query number the customer uses, with their phone, to read replies. */
  askQuery(query: NewQuery): Promise<number>;
  trackQuery(queryNo: number, phone: string): Promise<TrackedQuery | null>;
  replyToQuery(queryNo: number, phone: string, text: string): Promise<void>;

  // admin sign-in
  onAuthChange(listener: (user: AdminUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  isAdmin(): Promise<boolean>;

  // admin data
  getStats(): Promise<Stats>;
  listOrders(): Promise<Order[]>;
  setOrderStatus(id: string, status: OrderStatus): Promise<void>;
  updateOrder(id: string, changes: OrderChanges): Promise<void>;
  /**
   * `target` null writes down a new order (WhatsApp, phone); otherwise changes one that has not
   * been sent. Returns the order number.
   */
  saveOrder(target: { id: string; revision: number } | null, order: OrderInput): Promise<number>;
  /** Only cancelled orders, such as fake ones. */
  removeOrder(id: string): Promise<void>;
  listRequests(): Promise<CustomRequest[]>;
  updateRequest(id: string, changes: RequestChanges): Promise<void>;
  /** Only cancelled requests. */
  removeRequest(id: string): Promise<void>;
  referencePhotoUrl(path: string): Promise<string>;
  listQueries(): Promise<CustomerQuery[]>;
  /** The shop writes first, for example about an order. */
  messageCustomer(query: NewQuery): Promise<number>;
  replyAsShop(id: string, text: string): Promise<void>;
  setQueryStatus(id: string, status: QueryStatus): Promise<void>;
  /** Only closed conversations. */
  removeQuery(id: string): Promise<void>;
  listSubscribers(): Promise<Subscriber[]>;
  removeSubscriber(email: string): Promise<void>;
  /** `id` null creates a product. A new photo replaces `values.image`. */
  saveProduct(
    id: string | null,
    values: ProductInput,
    photo: Blob | null,
    /** The stock when the form was opened: only the admin's change to it is saved. */
    openedStock?: Product["stock"],
    /** Colours renamed in the form: their stock and open orders take the new name. */
    renames?: ColorRename[],
  ): Promise<void>;
  removeProduct(id: string): Promise<void>;
  /** `id` null creates a category. */
  saveCategory(id: string | null, values: Omit<Category, "id">): Promise<void>;
  removeCategory(id: string): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  /** Only the sections given are replaced. */
  saveContent(changes: Partial<SiteContent>): Promise<void>;
  /** Stores a picture and returns the address to show it from. */
  uploadImage(photo: Blob): Promise<string>;
}
