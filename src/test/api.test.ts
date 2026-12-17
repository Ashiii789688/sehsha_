/// <reference types="vite/client" />
import { beforeEach, describe, expect, it, vi } from "vitest";

import { route } from "@/server/http";
import { freshShop, shop } from "./test-shop";

// A visitor with no sign-in cookies.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
}));

// Supabase refuses every password.
vi.mock("@/server/supabase", () => ({
  supabase: () => ({
    auth: {
      signInWithPassword: async () => ({
        data: { session: null },
        error: { message: "Invalid login credentials" },
      }),
    },
  }),
}));

type Handler = (request: Request, context: unknown) => Promise<Response>;
const adminRoutes = import.meta.glob<Record<string, Handler>>("../app/api/admin/**/route.ts", {
  eager: true,
});

const request = (path: string, method = "GET", body?: unknown, headers = {}) =>
  new Request(`http://shop.test${path}`, {
    method,
    headers: { host: "shop.test", ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

beforeEach(freshShop);

describe("Admin routes", () => {
  it("refuses every one of them without a sign-in", async () => {
    let checked = 0;
    for (const [file, handlers] of Object.entries(adminRoutes)) {
      for (const [method, handler] of Object.entries(handlers)) {
        const response = await handler(request("/api/admin", method), {
          params: Promise.resolve({ id: "x" }),
        });
        expect(response.status, `${method} ${file}`).toBe(401);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(25);
  });
});

describe("Shop routes", () => {
  const order = {
    customer: {
      name: "Ayesha",
      phone: "0300 1234567",
      city: "Lahore",
      address: "House 1, Street 2",
      notes: "",
    },
    items: [{ productId: "sahar", size: "M", color: "Black", quantity: 1, price: 1 }],
    check: {},
  };

  it("takes the price from the database, not from the browser", async () => {
    const { POST } = await import("@/app/api/orders/route");
    const response = await POST(request("/api/orders", "POST", order), undefined);
    expect(response.status).toBe(200);
    expect((await shop.listOrders())[0]!.total).toBe(8500 + 250);
  });

  it("refuses a request sent from another website", async () => {
    const { POST } = await import("@/app/api/orders/route");
    const from = { origin: "https://elsewhere.example" };
    const response = await POST(request("/api/orders", "POST", order, from), undefined);
    expect(response.status).toBe(403);
    expect(await shop.listOrders()).toEqual([]);
  });

  it("answers a badly shaped request with a message, not a crash", async () => {
    const { POST } = await import("@/app/api/orders/route");
    for (const bad of [{}, { ...order, items: "all of them" }, null]) {
      const response = await POST(request("/api/orders", "POST", bad), undefined);
      expect(response.status).toBe(400);
    }
  });
});

describe("Guessing protection", () => {
  it("stops answering after 20 wrong tries from one phone", async () => {
    for (let i = 0; i < 20; i++) expect(await shop.trackOrder(9000 + i, "03001234567")).toBeNull();
    await expect(shop.trackOrder(9100, "03001234567")).rejects.toThrow(/Too many wrong tries/);
  });

  it("pauses sign-in after 10 wrong passwords, only for the place that made them", async () => {
    const { POST } = await import("@/app/api/auth/login/route");
    const attempt = (from: string) => {
      const body = { email: "owner@shop.test", password: "guess" };
      const headers = { "x-forwarded-for": from };
      return POST(request("/api/auth/login", "POST", body, headers), undefined);
    };
    for (let i = 0; i < 10; i++) expect((await attempt("1.1.1.1")).status).toBe(401);
    expect((await attempt("1.1.1.1")).status).toBe(429);
    expect((await attempt("2.2.2.2")).status).toBe(401);
  });

  it("answers a broken id with a message, not a crash", async () => {
    const handler = route(() => shop.setOrderStatus("not-an-id", "confirmed"));
    expect((await handler(request("/api/x", "POST"), undefined)).status).toBe(400);
  });

  it("keeps SQL in typed text as plain text", async () => {
    const name = "Robert'); drop table public.orders;--";
    await shop.askQuery({ name, phone: "03001234567", about: "", text: "Hello" });
    expect((await shop.listQueries())[0]!.customer_name).toBe(name);
    expect(await shop.listOrders()).toEqual([]);
  });
});

describe("Shop setup", () => {
  it("protects categories that are in use and names that are taken", async () => {
    await expect(shop.removeCategory("abayas")).rejects.toThrow(/first/);
    const twin = { name: "abayas", parentId: null, slot: null, sort: 9 };
    await expect(shop.saveCategory(null, twin)).rejects.toThrow(/already exists/);
  });

  it("saves only the parts of the page words that changed", async () => {
    await shop.saveContent({ fabrics: ["Silk"] });
    const { content } = await shop.fetchCatalog();
    expect(content.fabrics).toEqual(["Silk"]);
    expect(content.hero.title).toBe("Grace in Every Thread");
  });

  it("counts the dashboard numbers", async () => {
    await shop.subscribe("A@Example.com");
    await shop.subscribe("a@example.com");
    expect(await shop.getStats()).toMatchObject({
      orders: 0,
      newRequests: 1,
      products: 14,
      subscribers: 1,
    });
  });
});
