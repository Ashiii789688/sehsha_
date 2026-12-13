import { useEffect, useState } from "react";

/** State kept in localStorage. `ready` is false until the saved value has been read. */
export function useStored<T>(key: string, initial: T, isValid: (v: unknown) => v is T) {
  const [state, setState] = useState({ value: initial, ready: false });

  useEffect(() => {
    let value = initial;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (isValid(saved)) value = saved;
    } catch {
      // Unreadable storage: start empty.
    }
    setState({ value, ready: true });
    // Read once per key; the server cannot see localStorage, so this runs after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Another tab changed it (for example, placed the order): show the same here.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== key) return;
      try {
        const saved: unknown = JSON.parse(event.newValue ?? "null");
        setState((s) => ({ ...s, value: isValid(saved) ? saved : initial }));
      } catch {
        // Unreadable: keep what we have.
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!state.ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(state.value));
    } catch {
      // Private browsing or full storage: keep working in memory.
    }
  }, [key, state]);

  const set = (update: (previous: T) => T) => setState((s) => ({ ...s, value: update(s.value) }));

  return [state.value, set, state.ready] as const;
}
