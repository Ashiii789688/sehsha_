import { useBusy } from "@/shared/lib/single-flight";
import { useState, type FormEvent } from "react";
import { backend } from "@/shared/backend";
import { errorText } from "@/shared/backend/errors";
import { Field, FormError, inputClass, primaryButton } from "@/shared/components/form";
import { firstError, querySchema } from "@/shop/lib/validation";
import { useHydrated } from "@/shop/hooks/use-hydrated";

interface Props {
  about: string;
  onSent: (queryNo: number, phone: string) => void;
}

export function AskForm({ about, onSent }: Props) {
  const ready = useHydrated();
  const [form, setForm] = useState({ name: "", phone: "", about, text: "" });
  const [error, setError] = useState("");
  const [busy, run] = useBusy();

  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
    className: inputClass,
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = querySchema.safeParse(form);
    if (!parsed.success) return setError(firstError(parsed.error));
    setError("");
    await run(async () => {
      try {
        onSent(await backend.askQuery(parsed.data), parsed.data.phone);
      } catch (err) {
        setError(errorText(err));
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate inert={!ready} className="inert:opacity-60 space-y-4">
      <Field label="Full name">
        <input {...bind("name")} autoComplete="name" />
      </Field>
      <Field label="Phone / WhatsApp">
        <input {...bind("phone")} type="tel" autoComplete="tel" placeholder="03XX XXXXXXX" />
      </Field>
      <Field label="About (optional)">
        <input {...bind("about")} maxLength={60} placeholder="e.g. Order #1001, or a size" />
      </Field>
      <Field label="Your question">
        <textarea {...bind("text")} rows={4} maxLength={1000} />
      </Field>
      <FormError message={error} />
      <button disabled={busy} className={`w-full ${primaryButton}`}>
        {busy ? "Sending…" : "Send Question"}
      </button>
    </form>
  );
}
