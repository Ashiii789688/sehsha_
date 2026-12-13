import { z } from "zod";
import { localDate } from "@/shared/lib/date";
import { normalPhone } from "@/shared/lib/phone";

// The database repeats these checks; these give the visitor instant feedback.

const text = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max, message);

const phone = z
  .string()
  .transform(normalPhone)
  .pipe(z.string().min(1, "Please enter a mobile number like 03XX XXXXXXX."));

export const checkoutSchema = z.object({
  name: text(2, 80, "Please enter your name."),
  phone,
  city: text(2, 60, "Please enter your city."),
  address: text(8, 300, "Please enter your full address."),
  notes: z.string().trim().max(500),
});

const inches = (label: string, min: number, max: number) =>
  z.coerce
    .number({ invalid_type_error: `Please enter ${label}.` })
    .min(min, `${label} should be between ${min} and ${max} inches.`)
    .max(max, `${label} should be between ${min} and ${max} inches.`);

export const measurementFields = [
  { key: "length", label: "Length", min: 30, max: 70 },
  { key: "bust", label: "Bust", min: 24, max: 70 },
  { key: "shoulder", label: "Shoulder", min: 10, max: 25 },
  { key: "sleeve", label: "Sleeve", min: 10, max: 35 },
] as const;

export const customSchema = z.object({
  name: text(2, 80, "Please enter your name."),
  phone,
  city: text(2, 60, "Please enter your city."),
  garment: z.enum(["Abaya", "Dress"]),
  fabric: text(2, 60, "Please choose a fabric."),
  color: text(2, 60, "Please enter a colour."),
  length: inches("Length", 30, 70),
  bust: inches("Bust", 24, 70),
  shoulder: inches("Shoulder", 10, 25),
  sleeve: inches("Sleeve", 10, 35),
  neededBy: z
    .string()
    .refine((date) => !date || date >= localDate(), "Please choose today or a later date."),
  notes: z.string().trim().max(500),
});

export const firstError = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Please check the form.";

export const querySchema = z.object({
  name: text(2, 80, "Please enter your name."),
  phone,
  about: z.string().trim().max(60),
  text: text(1, 1000, "Please write your question."),
});
