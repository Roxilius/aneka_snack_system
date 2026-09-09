/**
 * Bentuk isian form Ekspor Laporan (UC-O-26 §19) — MURNI, tanpa `"use client"`.
 *
 * Logika "saringan mana yang relevan untuk jenis laporan apa" tinggal DI SINI, bukan
 * tersebar sebagai rangkaian `&&` di dalam JSX. Sebabnya: aturan itu harus cocok dengan
 * apa yang benar-benar dibaca builder di backend, dan aturan yang tersebar di JSX tidak
 * bisa dibaca sekali pandang untuk dicocokkan.
 */
import type { InvoiceStatus, ReportFormat, ReportType } from "@anekasnack/types";
import { INVOICE_STATUSES } from "@anekasnack/constants";

/** Saringan yang bisa ditawarkan sebuah jenis laporan. */
export type ExportFilterKey =
  | "outletId"
  | "salesUserId"
  | "productId"
  | "locationId"
  | "movementType"
  | "focReason"
  | "invoiceStatuses";

export interface ExportFormValues {
  reportType: ReportType;
  format: ReportFormat;
  dateFrom: string;
  dateTo: string;
  outletId: string;
  salesUserId: string;
  productId: string;
  locationId: string;
  movementType: string;
  focReason: string;
  invoiceStatuses: InvoiceStatus[];
}

interface ReportTypeOption {
  value: ReportType;
  label: string;
  /** Satu baris yang menyebut ISI berkasnya, bukan mengulang judulnya. */
  hint: string;
  filters: ExportFilterKey[];
  /**
   * `true` = laporan berlingkup SALDO, bukan periode: form hanya menampilkan SATU pemilih
   * tanggal ("Posisi per"). Tanggalnya boleh LAMPAU — server merekonstruksi sisa tagihan
   * dari alokasi kuitansi sampai tanggal itu. Yang tidak ada adalah tanggal MULAI: saldo
   * tidak punya awal periode, dan pemilih kedua di sana hanya menawarkan rentang yang
   * diabaikan server, sehingga owner yang menggesernya lalu melihat angka yang sama akan
   * menyimpulkan layarnya rusak.
   */
  singleDate?: boolean;
}

/**
 * Urutannya adalah urutan tampilan: yang paling sering diminta lebih dulu.
 *
 * Labelnya SALINAN dari `ReportLabels.titleOf` di backend, dan itu duplikasi yang
 * diterima sadar — keduanya dipakai di tempat yang berbeda (satu di layar, satu di dalam
 * berkas), dan yang wajib sama hanyalah KUNCINYA. Menyatukannya berarti backend memikul
 * teks layar atau layar mengambil teksnya lewat permintaan tambahan.
 */
export const EXPORT_REPORT_TYPE_OPTIONS: readonly ReportTypeOption[] = [
  {
    value: "SALES",
    label: "Penjualan",
    hint: "Invoice dan kuitansi pada periode, berurutan menurut waktu.",
    filters: ["outletId", "invoiceStatuses"],
  },
  {
    value: "RECEIVABLE_AGING",
    label: "Umur Piutang",
    hint: "Piutang beredar per outlet beserta sebaran umurnya, pada tanggal pilihan.",
    filters: ["outletId"],
    singleDate: true,
  },
  {
    value: "STOCK",
    label: "Stok",
    hint: "Ledger mutasi pada periode, plus saldo saat ini.",
    filters: ["productId", "locationId", "movementType"],
  },
  {
    value: "OPERATIONAL_ACTIVITY",
    label: "Aktivitas Operasional",
    hint: "Jejak seorang pengguna: dokumen penjualan dan mutasi stok yang dicatatnya.",
    filters: ["salesUserId"],
  },
  {
    value: "FOC",
    label: "Barang Gratis (FOC)",
    hint: "Pemberian barang gratis, termasuk yang dibatalkan.",
    filters: ["outletId", "focReason"],
  },
  {
    value: "SALES_PERFORMANCE",
    label: "Performa Sales",
    hint: "Peringkat sales pada periode, diurutkan menurut total penjualan.",
    filters: [],
  },
  {
    value: "TRIP_CLOSURE",
    label: "Penutupan Trip",
    hint: "Trip yang DITUTUP pada periode, beserta selisih setorannya.",
    filters: ["salesUserId"],
  },
];

export const EXPORT_FORMAT_OPTIONS: readonly { value: ReportFormat; label: string; hint: string }[] =
  [
    {
      value: "XLSX",
      label: "Excel (.xlsx)",
      hint: "Kolom uang berupa angka, bisa langsung dijumlahkan.",
    },
    {
      value: "PDF",
      label: "PDF",
      hint: "Siap cetak, berkepala nama dan logo UMKM.",
    },
  ];

export const MOVEMENT_TYPE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "IN", label: "Masuk" },
  { value: "OUT", label: "Keluar" },
  { value: "ADJUSTMENT", label: "Penyesuaian" },
  { value: "TRANSFER", label: "Pindah lokasi" },
];

export const FOC_REASON_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "SAMPLE", label: "Sampel" },
  { value: "PROMO", label: "Promo" },
  { value: "BONUS", label: "Bonus" },
  { value: "COMPLAINT_COMPENSATION", label: "Kompensasi komplain" },
  { value: "OTHER", label: "Lainnya" },
];

export const INVOICE_STATUS_OPTIONS: readonly { value: InvoiceStatus; label: string }[] =
  INVOICE_STATUSES.map((value) => ({
    value,
    label:
      value === "UNPAID"
        ? "Belum dibayar"
        : value === "PARTIAL"
          ? "Sebagian"
          : value === "PAID"
            ? "Lunas"
            : "Dibatalkan",
  }));

export function optionOf(reportType: ReportType): ReportTypeOption {
  return (
    EXPORT_REPORT_TYPE_OPTIONS.find((o) => o.value === reportType) ??
    EXPORT_REPORT_TYPE_OPTIONS[0]!
  );
}

/** Saringan yang ditawarkan untuk sebuah jenis laporan. */
export function filtersFor(reportType: ReportType): ExportFilterKey[] {
  return [...optionOf(reportType).filters];
}

/** Laporan berlingkup SALDO — satu pemilih tanggal, bukan rentang. */
export function isSingleDate(reportType: ReportType): boolean {
  return optionOf(reportType).singleDate === true;
}

export function defaultExportValues(
  range: { dateFrom: string; dateTo: string },
): ExportFormValues {
  return {
    reportType: "SALES",
    format: "XLSX",
    dateFrom: range.dateFrom,
    dateTo: range.dateTo,
    outletId: "",
    salesUserId: "",
    productId: "",
    locationId: "",
    movementType: "",
    focReason: "",
    invoiceStatuses: [],
  };
}

/**
 * Pesan penolakan pertama, atau `null` bila sah.
 *
 * Pagar layar dipasang lebih dulu supaya owner tak perlu menunggu satu perjalanan ke
 * server untuk mengetahui tanggalnya terbalik — server tetap menegakkan aturan yang sama
 * (ia yang berwenang), tapi jaring terakhir bukan tempat yang baik untuk kesalahan yang
 * bisa dilihat seketika.
 */
export function validateExportForm(values: ExportFormValues): string | null {
  if (!values.dateTo) return "Tanggal wajib diisi.";
  if (!isSingleDate(values.reportType)) {
    if (!values.dateFrom) return "Tanggal mulai wajib diisi.";
    if (values.dateTo < values.dateFrom) {
      return "Tanggal akhir tidak boleh lebih awal daripada tanggal mulai.";
    }
  }
  if (values.reportType === "OPERATIONAL_ACTIVITY" && !values.salesUserId) {
    // Laporan jejak SELALU tentang seseorang. Server membalas berkas kosong bila
    // penggunanya tak disebut, dan berkas kosong yang benar terbaca seperti berkas yang
    // gagal — jadi pintunya ditutup di sini, dengan sebab yang dikatakan.
    return "Pilih pengguna dulu — laporan aktivitas selalu tentang satu orang.";
  }
  return null;
}

/**
 * Bentuk payload `POST /report-exports`.
 *
 * Saringan yang TIDAK relevan bagi jenis laporannya dibuang, tidak dikirim kosong: nilai
 * yang tertinggal dari jenis yang dipilih sebelumnya akan tersimpan di `filters_json` lalu
 * dipajang berkasnya sebagai parameter yang tak pernah dipakai perakitnya.
 */
export function toCreateExportPayload(values: ExportFormValues): Record<string, unknown> {
  const relevant = new Set(filtersFor(values.reportType));
  const single = isSingleDate(values.reportType);
  return {
    reportType: values.reportType,
    format: values.format,
    // Laporan saldo mengirim tanggal yang sama di kedua ujung — server juga
    // menyeragamkannya, dan mengirimkan bentuk yang sudah benar membuat riwayat memajang
    // periode yang persis dipakai perakitnya.
    dateFrom: single ? values.dateTo : values.dateFrom,
    dateTo: values.dateTo,
    outletId: relevant.has("outletId") && values.outletId ? values.outletId : null,
    salesUserId: relevant.has("salesUserId") && values.salesUserId ? values.salesUserId : null,
    productId: relevant.has("productId") && values.productId ? values.productId : null,
    locationId: relevant.has("locationId") && values.locationId ? values.locationId : null,
    movementType:
      relevant.has("movementType") && values.movementType ? values.movementType : null,
    focReason: relevant.has("focReason") && values.focReason ? values.focReason : null,
    invoiceStatuses:
      relevant.has("invoiceStatuses") && values.invoiceStatuses.length > 0
        ? values.invoiceStatuses
        : null,
  };
}
