import type { User } from "@anekasnack/types";
import type { NavSection } from "@/shared/nav/nav-config";
import { permissionStrings } from "@/shared/lib/rbac";
import { visibleSections } from "@/shared/nav/visible-sections";
import { SidebarNav } from "./sidebar-nav";
import { BottomNav } from "./bottom-nav";

/**
 * Shell back-office — SLOT layout. Nav disaring RBAC lewat `visibleSections`
 * (fungsi murni yang diuji terpisah); filternya sengaja TIDAK ditulis inline di JSX.
 *
 * `shared/` adalah lapisan TERBAWAH: ia tidak boleh tahu feature apa pun. Karena itu
 * tipe user diambil dari BASE `@anekasnack/types` (bukan alias milik features/auth),
 * dan tombol keluar diterima sebagai SLOT yang dirakit lapisan app. Node `logoutSlot`
 * yang sama dirender dua kali (kaki sidebar + bar atas mobile) — hanya satu yang
 * terlihat pada tiap ukuran layar.
 *
 * Responsif: ≥1024px sidebar tetap; di bawahnya sidebar hilang, identitas + tombol
 * keluar pindah ke bar atas, dan grup nav pindah ke `BottomNav`. Konten mendapat
 * `pb-24` supaya baris terakhir tidak tertutup tab.
 *
 * Judul halaman TIDAK ada di sini melainkan di `PageHeader` (dirender tiap halaman),
 * karena judul dan aksinya milik halaman sedangkan layout Next tidak bisa menerima
 * prop dari page.
 */
export function AppShell({
  user,
  sections,
  areaLabel,
  logoutSlot,
  areaSwitchSlot,
  children,
}: {
  user: User;
  sections: NavSection[];
  areaLabel: string;
  logoutSlot: React.ReactNode;
  /**
   * Tautan ke area LAIN (Owner ⇄ Gudang), dirakit layout — pola yang sama dengan
   * `logoutSlot`, sebab `shared/` tak boleh tahu tentang izin milik feature mana pun.
   *
   * Ada karena akses lintas-area itu SAH tapi tak punya pintu: seed memberi OWNER
   * seluruh izin (V003 `roles CROSS JOIN permissions`), sehingga `/warehouse/*` memang
   * terbuka untuknya — hanya saja satu-satunya cara ke sana adalah mengetik URL, dan
   * halaman yang cuma bisa dicapai dengan mengetik URL terbaca sebagai kebocoran.
   *
   * `undefined` bila pengguna tak memegang izin area seberang (staf gudang), jadi
   * ketiadaannya BUKAN kondisi khusus yang harus ditangani di sini.
   */
  areaSwitchSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  const visible = visibleSections(sections, permissionStrings(user.role));

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <Brand areaLabel={areaLabel} />

        <div className="min-h-0 flex-1 overflow-y-auto">
          <SidebarNav sections={visible} />
          {/* Di BAWAH menu, bukan di atasnya: berpindah area adalah tindakan sesekali,
              sedangkan menu adalah yang dicari setiap kali. */}
          {areaSwitchSlot ? (
            <div className="border-t border-border px-3 py-3">{areaSwitchSlot}</div>
          ) : null}
        </div>

        <div className="flex items-center gap-2 border-t border-border px-3 py-3">
          <Avatar name={user.fullName} />
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-xs font-medium">{user.fullName}</span>
            <span className="truncate text-[0.625rem] text-hint">{String(user.role.name)}</span>
          </span>
          {logoutSlot}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-card px-4 py-2.5 lg:hidden">
          <Brand areaLabel={areaLabel} compact />
          <span className="ml-auto flex items-center gap-2">
            <Avatar name={user.fullName} />
            {logoutSlot}
          </span>
        </header>

        <main className="min-w-0 flex-1 pb-24 lg:pb-0">{children}</main>
      </div>

      <BottomNav sections={visible} />
    </div>
  );
}

function Brand({ areaLabel, compact }: { areaLabel: string; compact?: boolean }) {
  return (
    <div
      className={
        compact
          ? "flex min-w-0 items-center gap-2.5"
          : "flex items-center gap-2.5 border-b border-border px-4 py-4"
      }
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary font-display text-xs font-semibold text-primary-foreground">
        AS
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-display text-sm font-semibold">Aneka Snack</span>
        <span className="truncate text-[0.625rem] text-hint">{areaLabel}</span>
      </span>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft font-display text-[0.65rem] font-semibold text-primary-strong">
      {initials(name)}
    </span>
  );
}

/** "Rosneti" → "R"; "Masyhur Tanjung" → "MT". Maksimal dua huruf agar muat di kotak 32px. */
function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}
