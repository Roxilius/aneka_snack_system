import Link from "next/link";
import { ArrowLeft, Store } from "lucide-react";
import { receivablesListHref, type ReceivablesQuery } from "../params";

/**
 * Kepala halaman detail piutang satu outlet: NAVIGASI saja.
 *
 * Sengaja tidak memuat nama outlet maupun satu pun angka. Nama outlet hanya datang
 * bersama data piutangnya, dan data itu dimuat di dalam `Suspense` — menaruh nama di sini
 * berarti menahan seluruh kepala halaman (termasuk tombol kembali) sampai permintaan itu
 * selesai, lalu kehilangan judulnya sama sekali bila permintaannya gagal. Nama outlet
 * karena itu tinggal di kartu ringkasan, yang memang tahu kapan ia punya nama dan kapan
 * tidak.
 *
 * Tautan kembali MEMBAWA saringan yang sedang aktif (`receivablesListHref`): owner sampai
 * ke sini dari daftar yang sudah disaring dan diurutkan, dan kembali ke daftar penuh
 * halaman pertama berarti ia harus menyusunnya ulang setiap kali memeriksa satu outlet.
 */
export function ReceivableDetailHeader({
  outletId,
  query,
  canViewOutlet,
}: {
  outletId: string;
  query: ReceivablesQuery;
  /**
   * `outlet:read` — keluarga izin yang BERBEDA dari `invoice:read` yang menjaga halaman
   * ini. Tautan yang pasti berakhir di `/403` tidak ditawarkan (CLAUDE.md: aksi yang pasti
   * ditolak server tidak dipajang).
   */
  canViewOutlet: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link
        href={receivablesListHref(query)}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Kembali ke daftar piutang
      </Link>

      {canViewOutlet ? (
        <Link
          href={`/owner/outlets/${outletId}`}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary-strong underline-offset-4 hover:underline"
        >
          <Store className="size-4" />
          Lihat profil outlet
        </Link>
      ) : null}
    </div>
  );
}
