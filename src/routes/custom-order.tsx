import { useBusy } from "@/shared/lib/single-flight";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import {
  Field,
  FormError,
  inputClass,
  outlineButton,
  primaryButton,
} from "@/shared/components/form";
import { NumberInput } from "@/shared/components/NumberInput";
import { Shell } from "@/shop/components/Shell";
import { backend } from "@/shared/backend";
import { errorText } from "@/shared/backend/errors";
import { useCatalog } from "@/shop/hooks/use-catalog";
import { localDate } from "@/shared/lib/date";
import { compressImage } from "@/shared/lib/image";
import { customSchema, firstError, measurementFields } from "@/shop/lib/validation";
import { useHydrated } from "@/shop/hooks/use-hydrated";

export const Route = createFileRoute("/custom-order")({
  head: () => ({
    meta: [
      { title: "Custom Order — SEHSHA" },
      { name: "description", content: "Abayas and dresses stitched to your measurements." },
    ],
  }),
  loader: () => backend.fetchCatalog(),
  component: CustomOrder,
});

const empty = {
  name: "",
  phone: "",
  city: "",
  garment: "Abaya",
  fabric: "",
  color: "",
  length: "",
  bust: "",
  shoulder: "",
  sleeve: "",
  neededBy: "",
  notes: "",
};

function CustomOrder() {
  const ready = useHydrated();
  const { catalog } = useCatalog(Route.useLoaderData());
  const { fabrics } = catalog.content;
  const [form, setForm] = useState(empty);
  // Until the customer picks one, the first fabric on the admin's list is chosen.
  const fabric = form.fabric || fabrics[0] || "";
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, run] = useBusy();
  const [requestNo, setRequestNo] = useState<number | null>(null);

  const bind = (key: keyof typeof empty) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
    className: inputClass,
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = customSchema.safeParse({ ...form, fabric });
    if (!parsed.success) return setError(firstError(parsed.error));
    setError("");
    await run(async () => {
      try {
        const { length, bust, shoulder, sleeve, ...rest } = parsed.data;
        const number = await backend.submitCustomRequest(
          { ...rest, measurements: { length, bust, shoulder, sleeve } },
          photo ? await compressImage(photo) : null,
        );
        setRequestNo(number);
        window.scrollTo({ top: 0 });
      } catch (err) {
        setError(errorText(err));
      }
    });
  };

  return (
    <Shell catalog={catalog}>
      <section className="mx-auto max-w-2xl px-5 py-10 md:py-16">
        {requestNo ? (
          <div className="text-center">
            <h1 className="font-display text-4xl">Request received</h1>
            <p className="mt-4">
              Your request number is <strong>#{requestNo}</strong>.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              We will contact you with the price and delivery date. Nothing is charged now.
            </p>
            <p className="mt-4">
              <Link
                to="/track"
                search={{ order: requestNo, type: "custom" }}
                className={`inline-block ${outlineButton}`}
              >
                Check the price and progress
              </Link>
            </p>
            <p className="mt-4 text-sm">
              <Link
                to="/help"
                search={{ about: `Custom request #${requestNo}` }}
                className="underline"
              >
                Something to add or ask? Message us
              </Link>
            </p>
            <Link to="/" className={`mt-8 inline-block ${primaryButton}`}>
              Back to the Shop
            </Link>
          </div>
        ) : (
          <>
            <p className="text-center text-xs uppercase tracking-[0.25em] text-gold">
              Made for you
            </p>
            <h1 className="mt-3 text-center font-display text-4xl md:text-5xl">Custom Order</h1>
            <p className="mt-3 text-center text-sm text-muted-foreground">
              Tell us what you have in mind. We will reply with a price before any stitching starts.
            </p>
            <form
              onSubmit={submit}
              noValidate
              inert={!ready}
              className="inert:opacity-60 mt-8 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Garment">
                  <select {...bind("garment")}>
                    <option>Abaya</option>
                    <option>Dress</option>
                  </select>
                </Field>
                <Field label="Fabric">
                  <select {...bind("fabric")} value={fabric}>
                    {fabrics.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Colour">
                  <input {...bind("color")} placeholder="e.g. Deep olive" maxLength={60} />
                </Field>
              </div>
              <fieldset>
                <legend className="mb-2 font-display text-2xl">Measurements (inches)</legend>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {measurementFields.map((m) => (
                    <Field key={m.key} label={m.label}>
                      <NumberInput
                        decimal
                        value={form[m.key]}
                        onChange={(value) => setForm({ ...form, [m.key]: value })}
                      />
                    </Field>
                  ))}
                </div>
              </fieldset>
              <Field label="Reference photo (optional)">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                  className={`${inputClass} file:mr-3 file:rounded-full file:border-0 file:bg-sand file:px-4 file:py-1.5`}
                />
              </Field>
              <Field label="Design notes (optional)">
                <textarea {...bind("notes")} rows={3} maxLength={500} />
              </Field>
              <Field label="Needed by (optional)">
                <input {...bind("neededBy")} type="date" min={localDate()} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name">
                  <input {...bind("name")} autoComplete="name" />
                </Field>
                <Field label="Phone / WhatsApp">
                  <input
                    {...bind("phone")}
                    type="tel"
                    autoComplete="tel"
                    placeholder="03XX XXXXXXX"
                  />
                </Field>
              </div>
              <Field label="City">
                <input {...bind("city")} autoComplete="address-level2" />
              </Field>
              <FormError message={error} />
              <button disabled={busy} className={`w-full ${primaryButton}`}>
                {busy ? "Sending…" : "Send Request"}
              </button>
            </form>
          </>
        )}
      </section>
    </Shell>
  );
}
