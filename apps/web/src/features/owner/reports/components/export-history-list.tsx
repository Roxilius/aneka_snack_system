import Link from "next/link";
import { Download } from "lucide-react";
import type { PageResponse, ReportExport } from "@anekasnack/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AutoRefresh } from "@/shared/ui/auto-refresh";
import { EXPORT_HISTORY_PAGE_SIZE, buildExportHistoryHref, type FocQuery } from "../params";
import {
  exportStatusView,
  fileSizeLabel,
  hasUnfinishedExport,
  periodLabel,
  reportTypeLabel,
} from "../export-selectors";

/**
 * Riwayat ekspor milik pengguna yang sedang login (UC-O-26 §19).
 *
 * **Layar ini yang menggantikan notifikasi.** UC-O-26 A1 meminta owner "diberi tahu saat
 * berkasnya siap"; modul notifikasi belum ada (entity-nya berdiri, service/controllernya
 * kosong), dan membangunnya seluruhnya bukan cakupan use case ini. Yang dipakai sebagai
 * gantinya adalah daftar yang MENYEGAR DIRI — owner memang sedang berada di layar ini saat
 * menekan Buat berkas.
 *
 * **Penyegarannya MATI begitu seluruh job selesai** (`enabled`), dan sebabnya dikatakan:
 * daftar yang terus menjanjikan pembaruan atas sesuatu yang tak akan berubah lagi membuat
 * pengamat menunggu tanpa akhir, sekaligus membebani backend tanpa alasan. Intervalnya 10
 * detik, bukan 30 detik baku, sebab job kecil selesai dalam hitungan detik dan menunggu
 * setengah menit untuk melihat "Siap" terbaca seperti layar yang macet.
 */
export function ExportHistoryList({
  page,
  focQuery,
}: {
  page: PageResponse<ReportExport>;
  /** Dibawa supaya paginasi riwayat tidak membuang filter FOC yang sedang aktif. */
  focQuery: FocQuery;
}) {
  const jobs = page.content;

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-medium">Riwayat ekspor</h2>
          <p className="mt-0.5 text-xs text-hint">
            Berkas disimpan 7 hari; setelah itu barisnya tetap ada tapi harus dibuat ulang.
          </p>
        </div>
        <AutoRefresh
          enabled={hasUnfinishedExport(jobs)}
          intervalMs={10_000}
          disabledNote="Semua ekspor sudah selesai; daftar berhenti menyegar sendiri."
        />
      </header>

      {jobs.length === 0 ? (
        // Keadaan kosong MENJELASKAN, bukan sekadar "tidak ada data": daftar kosong pada
        // layar yang baru saja dibuka tak bisa dibedakan dari daftar yang gagal dimuat.
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          Belum ada ekspor. Isi form di atas untuk membuat berkas pertama.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Laporan</TableHead>
                <TableHead>Periode</TableHead>
                <TableHead>Format</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Baris</TableHead>
                <TableHead className="text-right">Berkas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((job) => {
                const status = exportStatusView(job);
                const size = fileSizeLabel(job);
                return (
                  <TableRow key={job.id}>
                    <TableCell className="font-medium">{reportTypeLabel(job)}</TableCell>
                    <TableCell className="text-muted-foreground">{periodLabel(job)}</TableCell>
                    <TableCell className="text-muted-foreground">{job.format}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          status.tone === "failed"
                            ? "destructive"
                            : status.tone === "ready"
                              ? "default"
                              : "secondary"
                        }
                      >
                        {status.label}
                      </Badge>
                      {status.hint && (
                        <p className="mt-1 max-w-[38ch] text-xs text-hint">{status.hint}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {/* `null` selagi belum selesai — dibedakan dari nol, yang berarti
                          periodenya memang kosong dan berkasnya tetap ada. */}
                      {job.rowCount === null ? "—" : job.rowCount.toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell className="text-right">
                      {job.downloadable ? (
                        <Button asChild size="sm" variant="outline">
                          {/*
                            Menuju Route Handler proxy, BUKAN backend langsung: browser tak
                            bisa memanggil Spring Boot (API_BASE_URL server-only, sesi
                            httpOnly). `download` dibiarkan tanpa nilai supaya nama berkas
                            datang dari Content-Disposition backend — satu tempat yang
                            menyusunnya.
                          */}
                          <a href={`/owner/reports/exports/${job.id}/download`} download>
                            <Download aria-hidden className="size-4" />
                            Unduh{size ? ` · ${size}` : ""}
                          </a>
                        </Button>
                      ) : (
                        <span className="text-xs text-hint">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {page.metadata.totalPages > 1 && (
        <nav
          aria-label="Halaman riwayat ekspor"
          className="flex items-center justify-between gap-3 border-t border-border px-4 py-3"
        >
          <p className="text-xs text-muted-foreground">
            Halaman {page.metadata.page + 1} dari {page.metadata.totalPages} ·{" "}
            {page.metadata.totalElements} ekspor
          </p>
          <div className="flex gap-2">
            <Button
              asChild={!page.metadata.first}
              size="sm"
              variant="outline"
              disabled={page.metadata.first}
            >
              {page.metadata.first ? (
                <span>Sebelumnya</span>
              ) : (
                <Link href={buildExportHistoryHref(focQuery, page.metadata.page - 1)}>
                  Sebelumnya
                </Link>
              )}
            </Button>
            <Button
              asChild={!page.metadata.last}
              size="sm"
              variant="outline"
              disabled={page.metadata.last}
            >
              {page.metadata.last ? (
                <span>Berikutnya</span>
              ) : (
                <Link href={buildExportHistoryHref(focQuery, page.metadata.page + 1)}>
                  Berikutnya
                </Link>
              )}
            </Button>
          </div>
        </nav>
      )}
    </section>
  );
}

/** Dipakai halaman untuk menghitung tinggi skeleton — satu sumber, bukan angka mirip. */
export const EXPORT_HISTORY_ROWS = EXPORT_HISTORY_PAGE_SIZE;
