import { useEffect, useState } from "react";
import { backend, isMock } from "@/shared/backend";
import type { Catalog } from "@/shared/backend/types";

/**
 * The catalogue for a shop page. With mock data the server cannot see the browser's saved
 * data, so it is read again after the page loads. `ready` is false until then.
 */
export function useCatalog(fromServer: Catalog) {
  const [saved, setSaved] = useState<Catalog | null>(null);
  useEffect(() => {
    if (isMock) backend.fetchCatalog().then(setSaved);
  }, [fromServer]);
  /** Reads the catalogue again, for when an order shows that it is out of date. */
  const reload = () => backend.fetchCatalog().then(setSaved);
  return { catalog: saved ?? fromServer, ready: !isMock || saved !== null, reload };
}
