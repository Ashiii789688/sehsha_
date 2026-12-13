import { useMutation } from "@tanstack/react-query";
import { backend } from "@/shared/backend";
import { FormError, inputClass } from "@/shared/components/form";
import { compressImage } from "@/shared/lib/image";

/** Shows a picture and lets the admin replace it. */
export function ImageField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const upload = useMutation({
    mutationFn: async (file: File) => backend.uploadImage(await compressImage(file)),
    onSuccess: onChange,
  });
  return (
    <div className="space-y-2">
      <label className="block">
        <span className="mb-1.5 block text-xs uppercase tracking-widest text-muted-foreground">
          {label}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload.mutate(file);
          }}
          className={inputClass}
        />
      </label>
      {upload.isPending && <p className="text-sm text-muted-foreground">Uploading…</p>}
      <FormError message={upload.error?.message ?? ""} />
      {value && <img src={value} alt="" className="h-32 rounded-xl object-cover" />}
    </div>
  );
}
