import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False until the page's code has loaded. The page is drawn by the server first, and whatever
 * is typed in that gap is wiped when the code arrives, so forms stay `inert` until then.
 */
export const useHydrated = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
