import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Card } from "@/admin/components/Card";
import { PageTitle } from "@/admin/components/PageTitle";
import { QueryState } from "@/admin/components/QueryState";
import { backend } from "@/shared/backend";
import { MAX_DELIVERY } from "@/shared/lib/limits";
import { Field, FormError, primaryButton } from "@/shared/components/form";
import { NumberInput } from "@/shared/components/NumberInput";
import type { Settings } from "@/shared/lib/pricing";

export const Route = createFileRoute("/admin/settings")({ component: SettingsPage });

function SettingsPage() {
  const catalog = useQuery({ queryKey: ["products"], queryFn: () => backend.fetchCatalog() });
  return (
    <>
      <PageTitle title="Settings" />
      <QueryState query={catalog} empty="" />
      {catalog.data && <SettingsForm settings={catalog.data.settings} />}
    </>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient();
  const [delivery, setDelivery] = useState(settings.deliveryCharge.toString());
  const [discount, setDiscount] = useState(settings.lookDiscount.toString());
  const save = useMutation({
    mutationFn: async () => {
      // An empty box must not quietly become 0 (free delivery).
      if (!delivery) throw new Error("Please enter the delivery charge (0 for free).");
      if (Number(delivery) > MAX_DELIVERY) {
        throw new Error(`Delivery can be at most Rs. ${MAX_DELIVERY.toLocaleString("en-PK")}.`);
      }
      if (!discount || Number(discount) > 90) {
        throw new Error("The discount must be between 0 and 90.");
      }
      await backend.saveSettings({
        deliveryCharge: Number(delivery),
        lookDiscount: Number(discount),
      });
    },
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Card>
      <form onSubmit={submit} className="max-w-sm space-y-4">
        <Field label="Delivery charge (Rs.)">
          <NumberInput value={delivery} onChange={setDelivery} />
        </Field>
        <Field label="Complete-look discount (%), 0 to turn off">
          <NumberInput value={discount} onChange={setDiscount} />
        </Field>
        <FormError message={save.error?.message ?? ""} />
        <button disabled={save.isPending} className={primaryButton}>
          Save Settings
        </button>
        {save.isSuccess && <span className="ml-3 text-sm text-muted-foreground">Saved</span>}
      </form>
    </Card>
  );
}
