import { useState, type FormEvent } from "react";
import { toEnglishDigits } from "@/shared/lib/digits";
import { backend } from "@/shared/backend";
import { errorText } from "@/shared/backend/errors";
import { Field, FormError, inputClass, primaryButton } from "@/shared/components/form";
import { useHydrated } from "@/shop/hooks/use-hydrated";

interface Props {
  queryNo: string;
  onFound: (queryNo: number, phone: string) => void;
}

/** Opening a conversation again needs its number and the phone it belongs to. */
export function FindQueryForm({ queryNo: initial, onFound }: Props) {
  const ready = useHydrated();
  const [queryNo, setQueryNo] = useState(initial);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const number = Number(toEnglishDigits(queryNo).replace(/\D/g, ""));
      const digits = toEnglishDigits(phone).replace(/[^0-9+]/g, "");
      if (await backend.trackQuery(number, digits)) onFound(number, digits);
      else setError("No question matches that number and phone.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate inert={!ready} className="inert:opacity-60 space-y-4">
      <Field label="Question number">
        <input
          value={queryNo}
          onChange={(e) => setQueryNo(e.target.value)}
          inputMode="numeric"
          placeholder="6-digit number"
          className={inputClass}
        />
      </Field>
      <Field label="Your phone">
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
        {busy ? "Looking…" : "See Replies"}
      </button>
    </form>
  );
}
