/**
 * Turunan tampilan riwayat ekspor (UC-O-26 §19). MURNI — tanpa I/O, tanpa React.
 *
 * Terpisah dari `selectors.ts` yang melayani laporan FOC: keduanya menghuni layar yang
 * sama tapi menjawab pertanyaan yang tak berhubungan, dan satu berkas yang berubah karena
 * dua alasan berbeda adalah berkas yang selalu punya konflik.
 */
import type { ReportExport } from "@anekasnack/types";
import { ERROR_MESSAGES, type ErrorCode } from "@anekasnack/constants";
import { EXPORT_REPORT_TYPE_OPTIONS } from "./form";

export type ExportTone = "waiting" | "running" | "ready" | "empty" | "gone" | "failed";

export interface ExportStatusView {
  label: string;
  tone: ExportTone;
  /** Kalimat pendek yang menjelaskan label; kosong bila labelnya sudah cukup. */
  hint: string;
}

/**
 * Keadaan sebuah job sebagaimana dibaca owner.
 *
 * **ENAM keadaan, bukan empat.** `SUCCEEDED` pecah menjadi tiga yang sengaja dibedakan:
 *
 * - **"Siap diunduh"** — ada berkas, ada isinya.
 * - **"Siap · tidak ada data"** (`rowCount === 0`) — berkasnya ADA dan BENAR; periodenya
 *   memang kosong, dan berkasnya sendiri berisi keterangan itu. Menampilkannya sebagai
 *   kegagalan akan membuat owner mengulang ekspor yang sudah benar; menampilkannya sama
 *   dengan yang berisi data akan membuatnya mengunduh berkas kosong tanpa curiga.
 * - **"Berkas sudah dibersihkan"** (`downloadable === false`) — retensinya lewat. Job-nya
 *   tetap SUCCEEDED, jadi layar yang hanya melihat `status` akan menawarkan tombol unduh
 *   untuk berkas yang tidak ada lagi. `downloadable` dihitung server justru untuk ini.
 */
export function exportStatusView(job: ReportExport): ExportStatusView {
  switch (job.status) {
    case "PENDING":
      return {
        label: "Menunggu giliran",
        tone: "waiting",
        hint: "Akan mulai dirakit dalam beberapa detik.",
      };
    case "RUNNING":
      return { label: "Sedang dirakit", tone: "running", hint: "" };
    case "FAILED":
      return {
        label: "Gagal",
        tone: "failed",
        // Pesan server dipakai lebih dulu bila ada — ia menyebut hal yang spesifik
        // (produk penghalang, jumlah baris). Katalog kode hanya cadangan.
        hint: job.errorMessage?.trim() || messageForExportCode(job.errorCode),
      };
    case "SUCCEEDED":
      if (!job.downloadable) {
        return {
          label: "Berkas sudah dibersihkan",
          tone: "gone",
          hint: "Buat ulang ekspornya untuk mengunduh lagi.",
        };
      }
      if (job.rowCount === 0) {
        return {
          label: "Siap · tidak ada data",
          tone: "empty",
          hint: "Berkasnya tetap dibuat dan menyebutkan bahwa periodenya kosong.",
        };
      }
      return { label: "Siap diunduh", tone: "ready", hint: "" };
    default:
      return { label: job.status, tone: "waiting", hint: "" };
  }
}

function messageForExportCode(code: string | null): string {
  if (!code) return "Coba buat ulang ekspornya.";
  return ERROR_MESSAGES[code as ErrorCode] ?? "Coba buat ulang ekspornya.";
}

/**
 * Apakah masih ada job yang bergerak — penentu `enabled` pada `AutoRefresh`.
 *
 * Penyegaran MATI begitu seluruh job selesai: layar yang terus menjanjikan pembaruan atas
 * daftar yang tak akan berubah lagi membuat owner menunggu sesuatu yang tak akan datang,
 * sekaligus membebani backend tanpa alasan. Aturan yang sama sudah dipakai pemantauan
 * trip berjalan.
 */
export function hasUnfinishedExport(jobs: readonly ReportExport[]): boolean {
  return jobs.some((job) => job.status === "PENDING" || job.status === "RUNNING");
}

/** Nama jenis laporan berbahasa Indonesia; nilai tak dikenal diteruskan apa adanya. */
export function reportTypeLabel(job: ReportExport): string {
  return (
    EXPORT_REPORT_TYPE_OPTIONS.find((o) => o.value === job.reportType)?.label ??
    job.reportType
  );
}

/**
 * Periode sebuah job sebagaimana dipajang barisnya.
 *
 * Laporan SALDO (kedua tanggalnya sama) berbunyi "Posisi per …", bukan rentang yang kedua
 * ujungnya identik: rentang seperti itu terbaca sebagai laporan satu hari, dan angka saldo
 * yang berdiri di bawahnya lalu disangka milik hari itu saja.
 */
export function periodLabel(job: ReportExport): string {
  return job.dateFrom === job.dateTo
    ? `Posisi per ${job.dateTo}`
    : `${job.dateFrom} – ${job.dateTo}`;
}

/** Ukuran berkas siap pajang; `null` selagi belum ada berkasnya. */
export function fileSizeLabel(job: ReportExport): string | null {
  if (job.fileSizeBytes === null || job.fileSizeBytes === undefined) return null;
  const kb = job.fileSizeBytes / 1024;
  return kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${(kb / 1024).toFixed(1)} MB`;
}
