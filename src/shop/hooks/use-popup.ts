import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

declare module "@tanstack/history" {
  interface HistoryState {
    popup?: string;
  }
}

/**
 * Which popup or drawer is open. Opening one adds a step to the browser's history, so the
 * phone's Back button closes it instead of leaving the shop.
 */
export function usePopup() {
  const router = useRouter();
  const navigate = useNavigate();
  const inHistory = useRouterState({ select: (s) => s.location.state.popup });
  const [popup, setPopup] = useState<string | null>(null);
  const current = useRef<string | null>(null); // set at once, so two clicks close only once

  const show = (name: string | null) => {
    current.current = name;
    setPopup(name);
  };

  // Back, or a link inside the popup, has left that history step.
  useEffect(() => {
    if (!inHistory) show(null);
  }, [inHistory]);

  const open = (name: string) => {
    show(name);
    void navigate({
      to: ".",
      search: true,
      hash: true,
      state: (previous) => ({ ...previous, popup: name }),
      replace: false,
      resetScroll: false,
    });
  };

  const close = () => {
    if (!current.current) return;
    show(null);
    if (router.history.location.state.popup) router.history.back();
  };

  return { popup, open, close };
}
