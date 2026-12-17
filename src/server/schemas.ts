import { z } from "zod";
import { orderStatuses, paymentStatuses, queryStatuses, requestStatuses } from "@/shared/api/types";
import { lookSlots, type LookSlot } from "@/shared/data/categories";

// The shape of everything the browser sends. Anything else is refused before the rules run.
// Unknown fields are dropped.

const short = z.string().max(300);
const long = z.string().max(5000);
const count = z.number().int().min(0).max(100_000_000);
const stock = z.record(z.string().max(100), count).nullable();

const customer = z.object({ name: short, phone: short, city: short, address: long, notes: long });
const line = z.object({
  productId: short,
  size: short,
  color: short,
  quantity: z.number().int(),
});

export const checkout = z.object({
  customer,
  items: z.array(line).max(100),
  check: z.object({ total: z.number().optional(), ref: short.optional() }),
});

export const tracking = z.object({ number: z.number().int().positive(), phone: short });
export const reply = tracking.extend({ text: long });
export const email = z.object({ email: short });
export const login = z.object({ email: short, password: short });
export const question = z.object({ name: short, phone: short, about: short, text: long });

export const stitching = z.object({
  name: short,
  phone: short,
  city: short,
  garment: short,
  fabric: short,
  color: short,
  measurements: z.record(z.string(), z.number()),
  notes: long,
  neededBy: short,
});

export const shopOrder = z.object({
  customer,
  items: z.array(line.extend({ itemId: z.number().int().optional() })).max(100),
  delivery: z.number().int(),
  ref: short.optional(),
});
export const changedOrder = z.object({ revision: z.number().int(), order: shopOrder });

export const orderStatus = z.object({ status: z.enum(orderStatuses) });
export const orderChanges = z.object({
  payment_status: z.enum(paymentStatuses).optional(),
  courier: short.optional(),
  tracking: short.optional(),
  admin_note: long.optional(),
});

export const requestChanges = z.object({
  status: z.enum(requestStatuses).optional(),
  quoted_price: z.number().int().positive().nullable().optional(),
  admin_note: long.optional(),
  garment: z.enum(["Abaya", "Dress"]).optional(),
  fabric: short.optional(),
  color: short.optional(),
  measurements: z.record(z.string().max(30), z.number()).optional(),
  needed_by: z.iso.date().nullable().optional(),
});

export const queryStatus = z.object({ status: z.enum(queryStatuses) });
export const shopReply = z.object({ text: long });

export const product = z.object({
  values: z.object({
    name: short,
    category: short,
    price: z.number().int(),
    oldPrice: z.number().int().nullable(),
    badge: z.enum(["New", "Sale"]).nullable(),
    colors: z.array(z.object({ name: short, hex: z.string().max(30) })).max(50),
    sizes: z.array(short).max(50),
    fabric: short.nullable(),
    image: z.string().max(1000),
    description: long,
    inStock: z.boolean(),
    stock,
  }),
  openedStock: stock.optional(),
  renames: z.array(z.object({ from: short, to: short })).max(50),
});

export const category = z.object({
  name: short,
  parentId: short.nullable(),
  slot: z.enum(lookSlots.map((s) => s.id) as [LookSlot, ...LookSlot[]]).nullable(),
  sort: z.number().int().min(-10_000).max(10_000),
});

export const settings = z.object({ deliveryCharge: count, lookDiscount: count });

const picture = z.string().max(1000);
export const content = z
  .object({
    hero: z.object({
      label: short,
      title: short,
      subtitle: long,
      button: short,
      image: picture,
      sideImage: picture,
      sideTitle: short,
      sideText: short,
    }),
    style: z.object({
      title: short,
      cards: z.array(z.object({ title: short, text: long, image: picture })).max(12),
    }),
    story: z.object({ title: short, text: long, image: picture }),
    contact: z.object({
      tagline: short,
      whatsapp: short,
      instagram: short,
      facebook: short,
      tiktok: short,
    }),
    sizes: z.array(z.object({ size: short, bust: short, waist: short })).max(30),
    fabrics: z.array(short).max(50),
  })
  .partial();
