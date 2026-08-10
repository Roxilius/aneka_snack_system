import type { PublicUser } from "@/features/auth";
import type { NavSection } from "@/shared/nav/nav-config";
import { permissionStrings } from "@/shared/lib/rbac";
import { DISPLAY_TIME_ZONE } from "@anekasnack/format";
import { SidebarNav } from "./sidebar-nav";
import { BottomNav } from "./bottom-nav";
import { LogoutButton } from "./logout-button";
import { ThemeToggle } from "./theme-toggle";

/**
 * Shell back-office. Nav disaring RBAC: item tanpa permission yang dimiliki user
 * disembunyikan (sumber: /auth/me).
 *
 * Responsif: ≥1024px sidebar tetap; di bawahnya sidebar hilang dan grup nav pindah
 * ke tab bawah, konten dapat `pb-20` agar tidak tertutup tab.
 */
export function AppShell({
  user,
  sections,
  areaLabel,
  children,
}: {
  user: PublicUser;
  sections: NavSection[];
  areaLabel: string;
  children: React.ReactNode;
}) {
  const perms = new Set(permissionStrings(user.role));
  const visible = sections
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.permission || perms.has(i.permission)) }))
    .filter((s) => s.items.length > 0);

  const firstName = user.fullName.split(" ")[0];

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-62 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-4">
          <span className="grid size-8 place-items-center rounded-md bg-primary font-display text-sm font-semibold text-primary-foreground">
            A
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-display text-sm font-semibold">Aneka Snack</span>
            <span className="text-[0.625rem] text-hint">{areaLabel}</span>
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <SidebarNav sections={visible} />
        </div>

        <div className="flex items-center gap-2 border-t border-border px-3 py-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft font-display text-xs font-semibold text-primary-strong">
            {firstName.slice(0, 1).toUpperCase()}
          </span>
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-xs font-medium">{user.fullName}</span>
            <span className="truncate text-[0.625rem] text-hint">{user.role.name}</span>
          </span>
          <LogoutButton />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-card px-4 py-3 lg:px-6">
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-display text-base font-semibold lg:text-lg">
              {greetingWIB()}, {firstName}
            </span>
            <span className="truncate text-xs text-hint">{todayWIB()}</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <span className="lg:hidden">
              <LogoutButton />
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 pb-20 lg:p-6 lg:pb-6">{children}</main>
      </div>

      <BottomNav sections={visible} />
    </div>
  );
}

/** Sapaan mengikuti jam WIB (bukan jam server). */
function greetingWIB(): string {
  const hour = Number(
    new Date().toLocaleString("id-ID", { timeZone: DISPLAY_TIME_ZONE, hour: "2-digit", hour12: false }),
  );
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

function todayWIB(): string {
  return new Date().toLocaleDateString("id-ID", {
    timeZone: DISPLAY_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
