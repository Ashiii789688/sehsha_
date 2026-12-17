import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";

export function ReferencePhoto({ path }: { path: string }) {
  const url = useQuery({
    queryKey: ["reference", path],
    staleTime: 4 * 60_000,
    queryFn: () => api.referencePhotoUrl(path),
  });
  if (url.error) return <p className="text-sm text-muted-foreground">Photo not available.</p>;
  if (!url.data) return null;
  return (
    <a href={url.data} target="_blank" rel="noreferrer">
      <img
        src={url.data}
        alt="Customer reference"
        loading="lazy"
        className="h-32 rounded-xl object-cover"
      />
    </a>
  );
}
