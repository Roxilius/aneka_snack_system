"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavSection } from "@/shared/nav/nav-config";
import { NAV_ICONS } from "@/shared/ui/nav-icons";
import { cn } from "@/shared/lib/cn";

/**
 * Tab bawah (<1024px) — satu tab per GRUP nav, bukan per item, supaya jumlahnya
 * tetap 3–4 dan sasaran sentuhnya lega (min-h-12 = 48px). Tujuan tab = item
 * pertama grup yang lolos filter RBAC.
 */
export function BottomNav({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 grid border-t border-border bg-card pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
      style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}
    >
      {sections.map((section) => {
        const Icon = NAV_ICONS[section.icon];
        const target = section.items[0];
        const active = section.items.some(
          (i) => pathname === i.href || pathname.startsWith(i.href + "/"),
        );
        return (
          <Link
            key={section.title}
            href={target.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-12 flex-col items-center justify-center gap-1 pt-2 text-[0.625rem]",
              active ? "font-semibold text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="size-5" />
            {section.shortTitle}
          </Link>
        );
      })}
    </nav>
  );
}
