import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";

/**
 * Tautan berpindah area back-office (Owner ⇄ Gudang).
 *
 * Ada karena akses lintas-area itu SAH tapi selama ini tak punya pintu. Seed memberi
 * OWNER seluruh izin (V003 `roles CROSS JOIN permissions`), termasuk
 * `dashboard:view_warehouse` yang menjaga shell `(warehouse)` — jadi `/warehouse/*`
 * memang terbuka untuk owner. Yang tidak ada hanyalah tautannya, sehingga satu-satunya
 * cara ke sana adalah mengetik URL. Halaman yang cuma bisa dicapai begitu terbaca sebagai
 * kebocoran, padahal ia justru hak yang disengaja.
 *
 * Yang TIDAK dilakukan: mengunci area lewat nama role. Seluruh gating di aplikasi ini
 * berbasis izin granular (CLAUDE.md), dan menambahkan satu pengecualian berbasis role
 * akan membuat dua aturan hidup berdampingan — yang satu bisa mengizinkan sementara yang
 * lain menolak, tanpa ada yang gagal.
 *
 * Dirender HANYA bila pemanggil sudah memastikan izinnya ada; komponen ini tidak
 * memeriksa apa pun sendiri, sebab `shared/` tak boleh tahu tentang katalog izin feature.
 */
export function AreaSwitchLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <ArrowLeftRight aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
}
