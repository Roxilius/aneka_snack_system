"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavSection } from "@/shared/nav/nav-config";
import { NAV_ICONS } from "@/shared/ui/nav-icons";
import { cn } from "@/shared/lib/cn";

/**
 * Sidebar nav (≥1024px). Ikon + label, item aktif memakai `primary-soft` supaya
 * kontrasnya tetap AA di terang maupun gelap. Di bawah 1024px sidebar disembunyikan
 * dan digantikan `BottomNav`.
 */
export function SidebarNav({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-5 px-3 py-4">
      {sections.map((section) => (
        <div key={section.title} className="flex flex-col gap-0.5">
          <p className="px-2 pb-1 text-[0.6rem] font-semibold tracking-[0.1em] text-hint uppercase">
            {section.title}
          </p>
          {section.items.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                  active
                    ? "bg-primary-soft font-semibold text-primary-strong"
                    : "text-foreground hover:bg-muted",
                )}
              >
                <Icon className={cn("size-4 shrink-0", !active && "text-muted-foreground")} />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
