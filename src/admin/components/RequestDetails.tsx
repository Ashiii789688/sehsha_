import { useSingleMutation } from "@/shared/lib/single-flight";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { formatDate } from "@/admin/format";
import { backend } from "@/shared/backend";
import type { CustomRequest, RequestChanges } from "@/shared/backend/types";
import {
  Field,
  FormError,
  inputClass,
  outlineButton,
  primaryButton,
} from "@/shared/components/form";
import { NumberInput } from "@/shared/components/NumberInput";
import { ReferencePhoto } from "./ReferencePhoto";

/** What the customer asked for, with a form to correct it after talking to them. */
export function RequestDetails({ r }: { r: CustomRequest }) {
  const [editing, setEditing] = useState(false);
  return editing ? (
    <EditForm r={r} onDone={() => setEditing(false)} />
  ) : (
    <>
      <p>
        {r.fabric} · {r.color}
      </p>
      <p className="capitalize">
        {Object.entries(r.measurements ?? {})
          .filter(([, v]) => typeof v === "number")
          .map(([k, v]) => `${k} ${v}″`)
          .join(" · ")}
      </p>
      {r.needed_by && <p>Needed by {formatDate(r.needed_by)}</p>}
      {r.notes && <p className="text-muted-foreground">“{r.notes}”</p>}
      {r.reference_path && <ReferencePhoto path={r.reference_path} />}
      <button onClick={() => setEditing(true)} className={outlineButton}>
        Edit details
      </button>
    </>
  );
}

function EditForm({ r, onDone }: { r: CustomRequest; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [opened] = useState(() => ({
    garment: r.garment,
    fabric: r.fabric,
    color: r.color,
    needed_by: r.needed_by ?? "",
    // Kept as text while typing, so "36." is not lost before the next digit.
    measurements: Object.fromEntries(
      Object.entries(r.measurements ?? {}).map(([name, v]) => [
        name,
        typeof v === "number" ? String(v) : "",
      ]),
    ),
  }));
  const [form, setForm] = useState(opened);
  const save = useSingleMutation({
    mutationFn: async () => {
      const measurements = Object.fromEntries(
        Object.entries(form.measurements).map(([name, value]) => [name, Number(value)]),
      );
      if (Object.values(measurements).some((v) => !(v >= 1 && v <= 100))) {
        throw new Error("Each measurement should be between 1 and 100 inches.");
      }
      // Only what was changed, so nothing else is overwritten.
      const changed = (key: keyof typeof form) =>
        JSON.stringify(form[key]) !== JSON.stringify(opened[key]);
      const changes: RequestChanges = {};
      if (changed("garment")) changes.garment = form.garment;
      if (changed("fabric")) changes.fabric = form.fabric;
      if (changed("color")) changes.color = form.color;
      if (changed("needed_by")) changes.needed_by = form.needed_by || null;
      if (changed("measurements")) changes.measurements = measurements;
      if (Object.keys(changes).length) await backend.updateRequest(r.id, changes);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onDone();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const bind = (key: "garment" | "fabric" | "color" | "needed_by") => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
    className: inputClass,
  });

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Garment">
          <select {...bind("garment")}>
            <option>Abaya</option>
            <option>Dress</option>
          </select>
        </Field>
        <Field label="Fabric">
          <input {...bind("fabric")} required maxLength={60} />
        </Field>
        <Field label="Colour">
          <input {...bind("color")} required maxLength={60} />
        </Field>
        <Field label="Needed by">
          <input {...bind("needed_by")} type="date" />
        </Field>
        {Object.entries(form.measurements).map(([name, value]) => (
          <Field key={name} label={`${name} (inches)`}>
            <NumberInput
              decimal
              value={value}
              onChange={(next) =>
                setForm({ ...form, measurements: { ...form.measurements, [name]: next } })
              }
            />
          </Field>
        ))}
      </div>
      <FormError message={save.error?.message ?? ""} />
      <div className="flex gap-2">
        <button disabled={save.busy} className={primaryButton}>
          Save details
        </button>
        <button type="button" onClick={onDone} className={outlineButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}
