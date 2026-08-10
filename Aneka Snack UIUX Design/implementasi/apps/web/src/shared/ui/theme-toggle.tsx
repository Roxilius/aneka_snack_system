"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/shared/lib/cn";

/**
 * Switch mode terang/gelap — **ikon saja, bentuk toggle** (tanpa teks).
 * Menulis class `.dark` di <html> dan menyimpan pilihan di localStorage
 * (kunci `asnack.theme`). Dipakai di halaman Login dan menu Setting.
 */
const KEY = "asnack.theme";

function apply(mode: "light" | "dark") {
  document.documentElement.classList.toggle("dark", mode === "dark");
  document.documentElement.style.colorScheme = mode;
}

export function ThemeToggle({ className }: { className?: string }) {
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    const initial =
      saved === "dark" || saved === "light"
        ? saved
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    setMode(initial);
    apply(initial);
    setMounted(true);
  }, []);

  const toggle = () => {
    const next = mode === "dark" ? "light" : "dark";
    setMode(next);
    apply(next);
    window.localStorage.setItem(KEY, next);
  };

  const dark = mode === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
      title={dark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
      className={cn(
        "flex items-center gap-0.5 rounded-full border border-border bg-muted p-[3px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        !mounted && "opacity-0",
        className,
      )}
    >
      <span
        className={cn(
          "flex h-7 w-8 items-center justify-center rounded-full transition-colors",
          dark ? "text-hint" : "bg-card text-primary shadow-sm",
        )}
      >
        <Sun aria-hidden className="size-4" />
      </span>
      <span
        className={cn(
          "flex h-7 w-8 items-center justify-center rounded-full transition-colors",
          dark ? "bg-border text-primary" : "text-hint",
        )}
      >
        <Moon aria-hidden className="size-4" />
      </span>
    </button>
  );
}
