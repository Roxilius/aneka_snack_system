/**
 * Turunan tampilan layar Performance — MURNI: tanpa I/O, tanpa React, tanpa `Date.now()`.
 *
 * **Tidak ada satu pun REKAP uang yang dihitung di sini.** Seluruh angka ringkasan datang
 * dari `summary` yang dihitung server atas SELURUH sales, bukan atas baris yang tampil
 * (§14.5). Menjumlahkan `content` akan menghasilkan angka yang cocok dengan yang terlihat
 * di layar dan karena itu tidak pernah terbaca salah — jenis kekeliruan yang paling lama
 * bertahan. Yang boleh hidup di sini hanya pelabelan dan perbandingan.
 */
import type {
  ExpenseCategory,
  InvoiceStatus,
  SalesPerformance,
  SalesPerformanceSummary,
} from "@anekasnack/types";
import type { PerformanceColumn, TopSalesBar } from "./types";

/**
 * Label status invoice & kategori biaya.
 *
 * Disalin — bukan diimpor dari `features/owner/trips` yang punya peta identik: `features/*`
 * DILARANG saling impor (CLAUDE.md). Menurunkannya ke `shared/lib` juga bukan jawabannya
 * di sini: yang di sana (`trip-params.ts`, `foc-labels.ts`) turun karena DUA layar
 * memutuskan aturan yang sama, sedangkan ini semata kata-kata tampilan — dan `shared/`
 * yang menampung setiap label akan menjadi tempat pembuangan, bukan sumber kebenaran.
 */
export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  UNPAID: "Belum dibayar",
  PARTIAL: "Dibayar sebagian",
  PAID: "Lunas",
  VOID: "Dibatalkan",
};

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  FUEL: "Bahan bakar",
  FOOD: "Makan",
  TOLL: "Tol",
  PARKING: "Parkir",
  LODGING: "Penginapan",
  CIGARETTE: "Rokok",
  OTHER: "Lainnya",
};

/** Banyaknya batang pada grafik — FR-PERF-04 menyebut lima. */
export const TOP_SALES_LIMIT = 5;

/** Banyaknya dokumen per jenis yang dibalas §14.6. Layar WAJIB menyebutkan pemotongan ini. */
export const PERFORMANCE_DOCUMENT_LIMIT = 20;

/**
 * Susunan kolom tabel peringkat. Urutannya mengikuti cara orang membacanya: identitas,
 * lalu hasil penjualan, lalu ongkosnya, lalu sisa yang belum tertagih.
 */
export const PERFORMANCE_COLUMNS: readonly PerformanceColumn[] = [
  { key: "salesName", label: "Sales", numeric: false },
  { key: "tripCount", label: "Trip", numeric: true },
  { key: "totalSales", label: "Penjualan", numeric: true },
  { key: "invoiceCount", label: "Invoice", numeric: true },
  { key: "outletVisited", label: "Outlet", note: "outlet unik", numeric: true },
  { key: "focValue", label: "FOC", numeric: true },
  { key: "expenseTotal", label: "Biaya", numeric: true },
  { key: "marginTrip", label: "Margin", numeric: true },
  { key: "avgActivityDurationMinutes", label: "Rata-rata kunjungan", numeric: true },
  { key: "outstandingReceivable", label: "Piutang", note: "saldo, bukan periode", numeric: true },
] as const;

/**
 * Rata-rata durasi: `null` BUKAN nol.
 *
 * Nol menit berarti kunjungan yang selesai seketika — keadaan yang berbeda, dan jauh
 * lebih jarang daripada "belum ada kunjungan yang selesai". Memajangnya sebagai "0 menit"
 * membuat sales yang belum bekerja terbaca sebagai sales tercepat.
 */
export function durationLabel(minutes: number | null): string {
  if (minutes === null) return "—";
  if (minutes < 60) return `${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} jam` : `${hours} jam ${rest} menit`;
}

/** Keterangan di bawah angka rata-rata yang kosong — supaya "—" tidak terbaca sebagai gagal muat. */
export const EMPTY_DURATION_HINT = "belum ada kunjungan yang selesai";

/**
 * Apakah keterangan "biaya perjalanan belum tercatat" perlu muncul.
 *
 * Sisi tulis modul penjualan belum ada (TECH_DEBT T-2) dan `trip_expenses` belum punya
 * satu pun baris, sehingga Biaya = Rp 0 dan Margin = Penjualan untuk semua orang. Kartu
 * yang DIAM saat nol terbaca persis seperti kartu yang rusak, jadi layar mengatakannya —
 * dan pemeriksaan ini membuat kalimatnya **hilang sendiri** begitu satu rupiah pun
 * tercatat, tanpa ada yang perlu ingat menghapusnya.
 */
export const needsExpenseNotice = (summary: SalesPerformanceSummary): boolean =>
  summary.expenseTotal === 0;

/**
 * Apakah keterangan "penjualan belum tercatat" perlu muncul — alasan yang sama, satu
 * lapis lebih dalam: selama T-2 belum lunas, tidak ada invoice BARU yang bisa lahir sama
 * sekali, sehingga seluruh kolom uang hanya memantulkan data seed.
 */
export const needsSalesNotice = (summary: SalesPerformanceSummary): boolean =>
  summary.totalSales === 0;

/**
 * Lima teratas untuk grafik, diambil dari `content` yang SUDAH diurut server.
 *
 * Sengaja tidak mengurut ulang: urutan grafik dan urutan tabel wajib berasal dari satu
 * sumber. Karena itu grafik hanya bermakna saat tabel sedang diurut menurut penjualan —
 * pemanggilnya yang memutuskan menampilkannya atau tidak (`isSortedByTotalSales`).
 *
 * Sales bernilai nol dibuang: batang tak terlihat pada grafik "lima teratas" hanya
 * memajang orang yang belum menjual apa pun sebagai peserta peringkat. Mereka tetap ada
 * di tabel di bawahnya, yang memang daftar penilaian.
 */
export function topSalesBars(content: readonly SalesPerformance[]): TopSalesBar[] {
  const rows = content.filter((row) => row.totalSales > 0).slice(0, TOP_SALES_LIMIT);
  const max = rows.reduce((acc, row) => Math.max(acc, row.totalSales), 0);
  if (max === 0) return [];

  return rows.map((row) => ({
    salesUserId: row.salesUserId,
    salesName: row.salesName,
    totalSales: row.totalSales,
    percentOfMax: Math.round((row.totalSales / max) * 100),
  }));
}

/** Grafik hanya jujur saat tabelnya diurut menurut penjualan menurun. */
export const isSortedByTotalSales = (sortBy: string, order: string): boolean =>
  sortBy === "totalSales" && order === "desc";

/** Nama pendek untuk sumbu grafik — nama lengkap Minang kerap tiga kata dan memotong batangnya. */
export function shortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts.length <= 2 ? fullName : parts.slice(0, 2).join(" ");
}
