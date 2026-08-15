/** Permukaan publik fitur Piutang & Umur Utang (UC-O-20). Di luar daftar ini = internal. */

// Read model (dipanggil dari Server Component)
export {
  getOutletReceivableView,
  getOutletView,
  listOutletReceiptsView,
  listOutstandingInvoicesView,
  listReceivableAgingView,
} from "./api/views";

// State URL (dipakai kedua halaman: daftar & detail)
export {
  EMPTY_RECEIVABLES_QUERY,
  RECEIVABLES_PAGE_SIZE,
  buildReceivablesHref,
  parseReceivablesQuery,
  receivablesListHref,
  type ReceivablesQuery,
} from "./params";

// Layar daftar
export { ReceivablesView } from "./components/receivables-view";
export {
  ReceivableCardSkeleton,
  ReceivablesSkeleton,
} from "./components/receivables-skeleton";

// Layar detail `/owner/receivables/{outletId}`
export { ReceivableDetailHeader } from "./components/receivable-detail-header";
export { OutletReceivableCard } from "./components/outlet-receivable-card";
export { OutstandingInvoicesCard } from "./components/outstanding-invoices-card";
export { ReceiptHistoryCard } from "./components/receipt-history-card";

/*
 * TIDAK diekspor, dan itu disengaja:
 *
 * - `searchOutletsAction` — dipakai `receivables-toolbar.tsx` DI DALAM fitur ini. Ia
 *   pemasok dropdown, bukan sesuatu yang perlu dipanggil halaman.
 * - `recordOfficePaymentAction` / `voidReceiptAction` — dipanggil dialog DI DALAM fitur
 *   ini, dan memang tak boleh dipanggil dari tempat lain: keduanya menerbitkan atau
 *   membatalkan dokumen uang, dan satu-satunya pintu yang menyebut konsekuensinya lebih
 *   dulu adalah dialognya.
 * - `RecordPaymentDialog` / `VoidReceiptDialog` — dirakit oleh kartunya masing-masing,
 *   yang memegang baris terpilih. Membukanya mengundang halaman merender dialog kedua
 *   tanpa daftar yang menjadi asal centangannya.
 * - `form.ts` (`toOfficePaymentPayload`, `validateOfficePayment`) — bentuk payload
 *   `POST /receipts/office` adalah urusan `actions.ts`, bukan sesuatu yang boleh dirakit
 *   pemanggil lain lalu dikirim lewat jalur yang tak melewati validasinya.
 * - `selectors.ts` (`bucketCells`, `toSummaryView`, `overdueLabel`) — membukanya
 *   mengundang halaman merakit ulang rekapnya sendiri, dan justru penjumlahan di layar
 *   itulah yang dihindari seluruh fitur ini (§13.1a: rekap datang dari `summary`).
 * - `AGING_BUCKET_LABEL` / `RECEIVABLE_STATUS_LABEL` — label milik tampilan; sumber
 *   URUTAN & nilainya tetap `RECEIVABLE_AGING_BUCKETS`/`RECEIVABLE_AGING_STATUSES` di
 *   `@anekasnack/constants`, yang bisa diimpor siapa pun tanpa lewat sini.
 */
