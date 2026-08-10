import { formatDateFull, formatTime } from "@anekasnack/format";
import { ThemeToggle } from "./theme-toggle";

/**
 * Baris header layar back-office: judul + waktu render di kiri, aksi milik layar
 * (mis. pemilih periode), lonceng, dan sakelar tema di kanan.
 *
 * Dirender oleh HALAMAN, bukan layout: judul dan aksinya milik halaman, sedangkan
 * layout Next tidak bisa menerima prop dari page. `notificationSlot` mengikuti pola
 * `logoutSlot` di AppShell — `shared/` tidak boleh mengimpor `features/*`, jadi
 * loncengnya dirakit di lapisan app.
 *
 * Subjudul memakai jam render server sebagai umur data: web tidak menyimpan cache
 * dashboard (pola "data tersimpan/basi" khusus mobile), jadi angka di layar selalu
 * sebaru permintaan terakhir.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  notificationSlot,
}: {
  title: string;
  /** Kosongkan untuk memakai tanggal + jam WIB saat render. */
  subtitle?: string;
  actions?: React.ReactNode;
  notificationSlot?: React.ReactNode;
}) {
  const now = new Date().toISOString();

  return (
    <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border bg-background px-4 py-3.5 lg:px-6">
      <div className="flex min-w-0 flex-col leading-tight">
        <h1 className="truncate font-display text-lg font-semibold lg:text-xl">{title}</h1>
        <p className="truncate text-xs text-hint">
          {subtitle ?? `${formatDateFull(now)} · ${formatTime(now)} WIB`}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-2">
        {actions}
        {notificationSlot}
        <ThemeToggle />
      </div>
    </header>
  );
}
