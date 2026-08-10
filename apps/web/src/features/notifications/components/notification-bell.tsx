"use client";

import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import type { NotificationFeed } from "@anekasnack/types";
import { formatDateTime } from "@anekasnack/format";
import { cn } from "@/shared/lib/cn";

/**
 * Lonceng notifikasi di header. Data masuk sebagai PROP dari Server Component —
 * komponen klien tidak boleh memanggil backend sendiri (semua fetch lewat BFF).
 *
 * `feed` boleh null (permintaan gagal): loncengnya tetap tampil tanpa badge, karena
 * kegagalan memuat notifikasi tidak boleh membuat header ikut hilang.
 *
 * Badge memakai `unreadCount` dari backend, bukan `items.filter(...)`: daftar item
 * dipotong untuk lonceng sedangkan badge harus menghitung seluruhnya.
 */
export function NotificationBell({ feed }: { feed: NotificationFeed | null }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const unread = feed?.unreadCount ?? 0;
  const items = feed?.items ?? [];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "relative grid size-9 place-items-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:text-primary-strong",
          open && "text-primary-strong",
        )}
      >
        <Bell className="size-4" />
        {unread > 0 ? (
          <span className="tabular absolute -top-1.5 -right-1.5 grid min-w-4.5 place-items-center rounded-full bg-danger px-1 text-[0.6rem] leading-4 font-semibold text-primary-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 flex w-[min(20rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-border bg-card shadow-lg"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <span className="font-display text-sm font-semibold">Notifikasi</span>
            <span className="text-[0.7rem] text-hint">{unread} belum dibaca</span>
          </div>

          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-hint">
              {feed ? "Belum ada notifikasi" : "Notifikasi gagal dimuat"}
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex gap-2.5 border-b border-muted px-4 py-3 last:border-b-0"
                >
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      item.isRead ? "bg-transparent" : "bg-primary",
                    )}
                    aria-hidden
                  />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span
                      className={cn(
                        "text-[0.8rem] leading-snug",
                        item.isRead ? "text-muted-foreground" : "font-medium",
                      )}
                    >
                      {item.title}
                    </span>
                    {item.body ? (
                      <span className="text-[0.7rem] leading-snug text-hint">{item.body}</span>
                    ) : null}
                    <span className="tabular text-[0.65rem] text-hint">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
