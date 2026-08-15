/**
 * Turunan tampilan layar Piutang. MURNI — tanpa I/O, tanpa React.
 *
 * Yang paling perlu dikunci di sini: **tidak ada satu pun REKAP uang yang dihitung
 * sendiri.** Rekap se-perusahaan datang utuh dari `summary` milik backend, dihitung atas
 * SELURUH hasil saringan — bukan atas 20 baris yang kebetulan tampil. Menjumlahkan
 * `content` di layar akan membuat kartu "Total piutang" diam-diam berhenti benar begitu
 * ada halaman kedua, dan tidak ada yang terlihat rusak (conventions.md §1).
 *
 * **Satu carve-out, ditambahkan 15 Agu 2026** bersama pencatatan pembayaran kantor:
 * `allocationPreview` di bawah MEMANG menghitung uang. Ia tidak melanggar aturan di atas,
 * dan bedanya penting — yang dijumlahkan bukan sebagian data yang menyamar sebagai
 * keseluruhan, melainkan persis baris-baris yang DICENTANG owner dan seluruhnya ada di
 * layar. Angkanya juga bukan laporan melainkan PERKIRAAN konsekuensi, dilabeli demikian
 * di dialog, dan otoritas alokasi tetap server. Perhitungannya sendiri didelegasikan ke
 * `allocateReceiptFifo` di `@anekasnack/calc` — paket ber-golden-fixture yang memuat
 * aturan FIFO yang sama dengan backend, bukan tafsir kedua yang ditulis di layar.
 */
import { allocateReceiptFifo, sumRp } from "@anekasnack/calc";
import { RECEIVABLE_AGING_BUCKETS } from "@anekasnack/constants";
import { formatNumber } from "@anekasnack/format";
import type {
  ReceivableAgingBuckets,
  ReceivableAgingSummary,
  Rupiah,
} from "@anekasnack/types";
import { AGING_BUCKET_LABEL, type AgingBucket } from "./params";
import type {
  AgingBucketView,
  AllocationPreviewView,
  PayableInvoiceView,
  ReceivablesSummaryView,
} from "./types";

/**
 * Nilai enum saringan → nama field pada payload.
 *
 * Dua ejaan untuk hal yang sama memang canggung, tapi keduanya milik backend: `bucket`
 * dikirim sebagai `DAYS_31_60` di query string, sementara angkanya dibalas sebagai
 * `days31To60` di body (wire JSON camelCase, keputusan 9). Peta ini satu-satunya tempat
 * keduanya bertemu — tanpa ia, setiap komponen akan menebak sendiri.
 */
const BUCKET_FIELD: Record<AgingBucket, keyof ReceivableAgingBuckets> = {
  DAYS_0_30: "days0To30",
  DAYS_31_60: "days31To60",
  DAYS_61_90: "days61To90",
  OVER_90: "over90",
};

/**
 * Empat kolom umur dalam URUTAN yang sama di mana pun ia dirender.
 *
 * Menerima `ReceivableAgingSummary` juga karena rekap se-perusahaan membawa keempat
 * field yang persis sama namanya — jadi satu deret, bukan dua yang bisa terbalik
 * urutannya. Urutannya sendiri diambil dari `RECEIVABLE_AGING_BUCKETS`, sumber yang sama
 * dengan pilihan pada saringan, sehingga "bucket ketiga" di dropdown selalu kolom ketiga
 * di tabel.
 */
export function bucketCells(source: ReceivableAgingBuckets): AgingBucketView[] {
  return RECEIVABLE_AGING_BUCKETS.map((bucket) => ({
    bucket,
    label: AGING_BUCKET_LABEL[bucket],
    amount: source[BUCKET_FIELD[bucket]],
  }));
}

/** Isi kartu rekap. `outletCount` & `totalOutstanding` diteruskan APA ADANYA. */
export function toSummaryView(summary: ReceivableAgingSummary): ReceivablesSummaryView {
  return {
    outletCount: summary.outletCount,
    totalOutstanding: summary.totalOutstanding,
    buckets: bucketCells(summary),
  };
}

/**
 * Keterangan umur di sebelah tanggal jatuh tempo terlama.
 *
 * `null` untuk tiga keadaan yang berujung sama: field tak dikirim, bernilai null, atau
 * belum lewat tempo. Menuliskan "0 hari" — apalagi angka negatif — di sebelah tanggal
 * yang justru BELUM jatuh membuat baris sehat terbaca seperti tunggakan yang baru saja
 * terjadi. Baris seperti itu tetap punya tanggalnya, dan itu sudah cukup.
 *
 * Angkanya TIDAK dihitung ulang dari `oldestDueDate`: jam browser bisa berbeda dari jam
 * server, dan ambang yang menjadikan sebuah baris `OVERDUE` diputuskan server — dua
 * sumber waktu berarti badge dan angka bisa bertentangan pada baris yang sama.
 */
export function overdueLabel(daysOverdue: number | null | undefined): string | null {
  return typeof daysOverdue === "number" && daysOverdue > 0
    ? `${formatNumber(daysOverdue)} hari`
    : null;
}

/**
 * PERKIRAAN akibat sebuah pembayaran: ke mana uangnya pergi, invoice mana yang tertutup,
 * dan berapa sisanya setelah itu.
 *
 * Ada supaya dialog bisa menyebut konsekuensinya SEBELUM dikirim — pola yang sama dengan
 * `close-trip-dialog`, yang menyebut selisih setoran sebelum trip terkunci. Owner yang
 * baru mengetahui bahwa pembayarannya menutup invoice yang salah setelah kuitansi terbit
 * harus membatalkannya, dan pembatalan itu meninggalkan jejaknya sendiri.
 *
 * **Urutan FIFO tidak ditentukan di sini.** `allocateReceiptFifo` yang memutuskannya
 * (`issuedAt` menaik), dan ia paket yang sama yang dipakai mobile serta ber-golden-fixture
 * bersama backend. Mengurutkannya sendiri di layar akan melahirkan tafsir kedua yang
 * menyimpang diam-diam begitu salah satu sisi berubah.
 */
export function allocationPreview(
  selected: readonly PayableInvoiceView[],
  payAmount: Rupiah,
): AllocationPreviewView {
  const byId = new Map(selected.map((inv) => [inv.id, inv]));
  const result = allocateReceiptFifo(
    selected.map((inv) => ({
      invoiceId: inv.id,
      issuedAt: inv.issuedAt,
      outstanding: inv.outstanding,
    })),
    payAmount,
  );

  const rows = result.allocations.map((line) => ({
    invoiceId: line.invoiceId,
    docNo: byId.get(line.invoiceId)?.docNo ?? "",
    allocatedAmount: line.allocatedAmount,
    remainingOutstanding: line.remainingOutstanding,
    willClose: line.remainingOutstanding === 0,
  }));

  /**
   * Sisa dihitung dari Σ tagihan terpilih dikurangi yang teralokasi, BUKAN dari
   * menjumlahkan `remainingOutstanding` baris di atas: `allocateReceiptFifo` berhenti
   * begitu uangnya habis, jadi invoice yang tak kebagian sepeser pun tidak punya baris
   * sama sekali — dan sisanya yang utuh justru akan hilang dari totalnya.
   */
  const totalTerpilih = sumRp(selected.map((inv) => inv.outstanding));

  return {
    rows,
    totalAllocated: result.totalAllocated,
    unallocated: result.unallocated,
    closedCount: rows.filter((row) => row.willClose).length,
    remainingTotal: Math.max(0, totalTerpilih - result.totalAllocated),
  };
}
