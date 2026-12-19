"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons";

export function ThemeToggle() {
  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {}
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch light or dark theme"
      title="Switch theme"
      className="ml-1 inline-flex size-9 items-center justify-center rounded-[10px] border bg-card text-muted-foreground transition-colors hover:text-foreground"
    >
      {/* Both icons render; CSS shows the right one, so there is no mismatch before hydration. */}
      <HugeiconsIcon icon={Sun03Icon} size={16} className="dark:hidden" />
      <HugeiconsIcon icon={Moon02Icon} size={16} className="hidden dark:block" />
    </button>
  );
}
