import { useMutation, type UseMutationOptions } from "@tanstack/react-query";
import { useRef, useState } from "react";

// A greyed-out button is not enough: clicks can arrive before the screen has redrawn, and
// each would save again. These hooks take the lock at once.

/** For a form on the shop: run the task unless it is already running. */
export function useBusy() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return [busy, run] as const;
}

/**
 * useMutation that cannot be started twice. `cooldown` keeps it locked a little after it
 * finishes, for a button that another action takes the place of (Confirm, then Ship).
 */
export function useSingleMutation<Data = unknown, Variables = void>(
  options: UseMutationOptions<Data, Error, Variables>,
  cooldown = 0,
) {
  const running = useRef(false);
  const [cooling, setCooling] = useState(false);

  const release = () => {
    running.current = false;
    setCooling(false);
  };
  const mutation = useMutation<Data, Error, Variables>({
    ...options,
    onSettled: async (...args) => {
      try {
        await options.onSettled?.(...args);
      } finally {
        if (cooldown) {
          setCooling(true);
          setTimeout(release, cooldown);
        } else release();
      }
    },
  });

  const mutate = (variables: Variables) => {
    if (running.current) return;
    running.current = true;
    mutation.mutate(variables);
  };
  return { ...mutation, mutate, busy: mutation.isPending || cooling };
}
