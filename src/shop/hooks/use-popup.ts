import { useEffect, useRef, useState } from "react";

/**
 * Which popup or drawer is open. Opening one adds a step to the browser's history, so the
 * phone's Back button closes it instead of leaving the shop.
 */
export function usePopup() {
  const [popup, setPopup] = useState<string | null>(null);
  const current = useRef<string | null>(null); // set at once, so two clicks close only once

  const show = (name: string | null) => {
    current.current = name;
    setPopup(name);
  };

  useEffect(() => {
    // Back has left the popup's history step.
    const back = () => {
      if (window.history.state?.popup !== current.current) show(null);
    };
    // A link inside the popup leads somewhere else in the shop.
    const follow = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href^='/']");
      if (link && !link.hasAttribute("target")) show(null);
    };
    window.addEventListener("popstate", back);
    window.addEventListener("click", follow);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("click", follow);
    };
  }, []);

  const open = (name: string) => {
    show(name);
    window.history.pushState({ popup: name }, "");
  };

  const close = () => {
    if (!current.current) return;
    show(null);
    if (window.history.state?.popup) window.history.back();
  };

  return { popup, open, close };
}
