import { seedCategories, type Category } from "@/shared/data/categories";
import { defaultContent, type SiteContent } from "@/shared/data/content";
import { demoProducts, type Product } from "@/shared/data/products";
import { defaultSettings, type Settings } from "@/shared/lib/pricing";
import type { CustomerQuery, CustomRequest, Order, Subscriber } from "./types";

export interface MockDatabase {
  products: Product[];
  categories: Category[];
  settings: Settings;
  content: SiteContent;
  orders: Order[];
  requests: CustomRequest[];
  queries: CustomerQuery[];
  subscribers: Subscriber[];
}

/** Made-up starting data, so the admin panel has something to show. */
export function sampleData(): MockDatabase {
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  return {
    // One product starts with a small stock, to show how counting works.
    products: demoProducts.map((p) => (p.id === "mina" ? { ...p, stock: { "|Tan": 2 } } : p)),
    categories: seedCategories,
    settings: defaultSettings,
    content: defaultContent,
    orders: [
      {
        id: "sample-order",
        order_no: 1001,
        customer_name: "Sample Customer",
        phone: "03000000000",
        city: "Lahore",
        address: "Sample address, Street 1",
        notes: "",
        subtotal: 8500,
        discount: 0,
        delivery: 250,
        total: 8750,
        status: "delivered",
        payment_status: "received",
        courier: "",
        tracking: "",
        admin_note: "",
        history: [
          { status: "pending", at: daysAgo(3) },
          { status: "confirmed", at: daysAgo(3) },
          { status: "shipped", at: daysAgo(2) },
          { status: "delivered", at: daysAgo(1) },
        ],
        created_at: daysAgo(3),
        order_items: [
          {
            id: 1,
            product_id: "sahar",
            name: "Sahar Pleated Abaya",
            price: 8500,
            size: "M",
            color: "Black",
            quantity: 1,
          },
        ],
      },
    ],
    requests: [
      {
        id: "sample-request",
        request_no: 501,
        customer_name: "Sample Customer",
        phone: "03000000000",
        city: "Multan",
        garment: "Abaya",
        fabric: "Premium Nida",
        color: "Deep olive",
        measurements: { length: 54, bust: 36, shoulder: 15, sleeve: 23 },
        notes: "Bell sleeves, please.",
        needed_by: null,
        reference_path: null,
        status: "new",
        quoted_price: null,
        admin_note: "",
        created_at: daysAgo(1),
      },
    ],
    queries: [
      {
        id: "sample-query",
        query_no: 482913,
        customer_name: "Sample Customer",
        phone: "03000000000",
        about: "Custom request #501",
        messages: [
          {
            from: "customer",
            text: "Can the sleeves be a little longer than the measurement I sent?",
            at: daysAgo(1),
          },
        ],
        status: "open",
        created_at: daysAgo(1),
        updated_at: daysAgo(1),
      },
    ],
    subscribers: [{ email: "sample@example.com", created_at: daysAgo(2) }],
  };
}
