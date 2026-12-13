import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { backend } from "@/shared/backend";
import { errorText } from "@/shared/backend/errors";
import type { TrackedOrder, TrackedRequest } from "@/shared/backend/types";
import { Field, FormError, inputClass, primaryButton } from "@/shared/components/form";
import { OrderResult, RequestResult } from "@/shop/components/track/TrackResults";
import { Shell } from "@/shop/components/Shell";
import { toEnglishDigits } from "@/shared/lib/digits";
import { useHydrated } from "@/shop/hooks/use-hydrated";
import { useCatalog } from "@/shop/hooks/use-catalog";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [{ title: "Track Order — SEHSHA" }, { name: "robots", content: "noindex" }],
  }),
  // ?order=502&type=custom opens the page ready to check a custom request.
  validateSearch: (search: Record<string, unknown>): { order?: number; type?: "custom" } => ({
    ...(Number(search["order"]) > 0 ? { order: Number(search["order"]) } : {}),
    ...(search["type"] === "custom" ? { type: "custom" as const } : {}),
  }),
  loader: () => backend.fetchCatalog(),
  component: Track,
});

function Track() {
  const ready = useHydrated();
  const { catalog } = useCatalog(Route.useLoaderData());
  const search = Route.useSearch();
  const [custom, setCustom] = useState(search.type === "custom");
  const [orderNo, setOrderNo] = useState(search.order?.toString() ?? "");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<{
    order?: TrackedOrder;
    request?: TrackedRequest;
  } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const number = Number(toEnglishDigits(orderNo).replace(/\D/g, ""));
      const digits = toEnglishDigits(phone).replace(/[^0-9+]/g, "");
      const request = custom ? await backend.trackRequest(number, digits) : null;
      const order = custom ? null : await backend.trackOrder(number, digits);
      if (request) setResult({ request });
      else if (order) setResult({ order });
      else setError(`No ${custom ? "request" : "order"} matches that number and phone.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell catalog={catalog}>
      <section className="mx-auto max-w-md px-5 py-10 md:py-16">
        <h1 className="text-center font-display text-4xl md:text-5xl">Track Your Order</h1>
        <form
          onSubmit={submit}
          noValidate
          inert={!ready}
          className="inert:opacity-60 mt-8 space-y-4"
        >
          <div className="flex justify-center gap-2">
            {[
              { isCustom: false, label: "Shop order" },
              { isCustom: true, label: "Custom request" },
            ].map((kind) => (
              <button
                key={kind.label}
                type="button"
                aria-pressed={custom === kind.isCustom}
                onClick={() => {
                  setCustom(kind.isCustom);
                  setResult(null);
                  setError("");
                }}
                className={`rounded-full border px-5 py-2 text-sm ${custom === kind.isCustom ? "border-espresso bg-espresso text-ivory" : "border-taupe hover:bg-sand"}`}
              >
                {kind.label}
              </button>
            ))}
          </div>
          <Field label={custom ? "Request number" : "Order number"}>
            <input
              value={orderNo}
              onChange={(e) => setOrderNo(e.target.value)}
              inputMode="numeric"
              placeholder={custom ? "501" : "1001"}
              className={inputClass}
            />
          </Field>
          <Field label={custom ? "Phone used for the request" : "Phone used for the order"}>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              type="tel"
              placeholder="03XX XXXXXXX"
              className={inputClass}
            />
          </Field>
          <FormError message={error} />
          <button disabled={busy} className={`w-full ${primaryButton}`}>
            {busy ? "Looking…" : "Track"}
          </button>
        </form>
        {result?.order && <OrderResult order={result.order} />}
        {result?.request && <RequestResult request={result.request} />}
      </section>
    </Shell>
  );
}
