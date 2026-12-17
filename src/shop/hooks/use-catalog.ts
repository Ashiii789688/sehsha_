import { useState } from "react";
import { api } from "@/shared/api";
import type { Catalog } from "@/shared/api/types";

/** The catalogue for a shop page: the server sends it with the page. */
export function useCatalog(fromServer: Catalog) {
  const [fresh, setFresh] = useState<{ replaces: Catalog; catalog: Catalog } | null>(null);
  /** Reads the catalogue again, for when an order shows that it is out of date. */
  const reload = () =>
    api.fetchCatalog().then((catalog) => setFresh({ replaces: fromServer, catalog }));
  const catalog = fresh?.replaces === fromServer ? fresh.catalog : fromServer;
  return { catalog, reload };
}
