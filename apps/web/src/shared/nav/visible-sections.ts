import type { NavSection } from "./nav-config";

/**
 * Saring menu berdasarkan permission yang dimiliki user (sumber: `/auth/me`).
 *
 * Diekstrak dari `AppShell` supaya bisa diuji: ini keputusan yang menyangkut
 * keamanan-tampilan, dan sebelumnya terkubur di dalam JSX sehingga satu-satunya cara
 * memverifikasinya adalah membuka browser.
 *
 * Dua aturan yang mudah salah bila ditulis ulang:
 * - Item **tanpa** `permission` selalu tampil (mis. menu profil).
 * - Section yang seluruh itemnya tersaring ikut dibuang — jangan sisakan judul kosong.
 *
 * Catatan: ini hanya menyembunyikan menu. Penegakan sebenarnya tetap di
 * `requirePermissionPage` (server) — menyembunyikan tautan bukan kontrol akses.
 */
export function visibleSections(sections: NavSection[], permissions: string[]): NavSection[] {
  const owned = new Set(permissions);
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !item.permission || owned.has(item.permission)),
    }))
    .filter((section) => section.items.length > 0);
}
