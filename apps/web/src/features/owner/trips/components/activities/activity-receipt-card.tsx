import { ArrowRight, Banknote, Landmark, User } from "lucide-react";
import type { Receipt, ReceiptAllocation } from "@anekasnack/types";
import { formatCurrency, formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/shared/lib/cn";
import { InvoiceStatusBadge } from "./invoice-status-badge";

/**
 * UANG YANG BENAR-BENAR DITERIMA — kartu ketiga dari empat, dan satu-satunya yang
 * menjawab "tagihannya sudah dibayar belum, oleh siapa, dengan apa".
 *
 * **Tidak dilingkupi kunjungan, melainkan invoice.** `sales.receipts` sengaja tak punya
 * `activity_id` (§8.5): satu kuitansi boleh melunasi beberapa invoice dari kunjungan
 * yang berbeda-beda, sehingga ia tak punya satu kunjungan pun untuk ditunjuk. Perakitan
 * daftar invoice → daftar kuitansi karena itu dikerjakan lapisan `app`, bukan di sini.
 *
 * Tiga hal yang tidak boleh disederhanakan di kartu ini, semuanya karena isinya uang:
 *
 * 1. **`allocations` dirender sebagai DAFTAR, bukan baris pertama saja.** Satu kuitansi
 *    yang melunasi dua invoice akan terbaca "menutup INV-A" bila hanya alokasi pertama
 *    yang tampil, dan sisa uangnya lenyap dari layar tanpa ada yang terlihat kurang.
 * 2. **`VOID` TETAP ditampilkan**, dicoret dan disertai alasan serta siapa yang
 *    membatalkannya. Menyaringnya keluar menghapus jejak bahwa penerimaan itu pernah
 *    dicatat — justru jejak itulah yang dicari saat setoran tak cocok. Yang wajib
 *    mengabaikan kuitansi batal adalah PERHITUNGAN uang, dan itu urusan backend.
 * 3. **Tidak ada baris total.** Backend tak mengirim rekap untuk lingkup ini, dan
 *    menjumlahkan `content` di layar berarti memilih sendiri apakah yang batal ikut
 *    dihitung — keputusan uang yang tak boleh lahir di komponen tampilan.
 */
export function ActivityReceiptCard({
  receipts,
  invoiceCount,
}: {
  /** `null` = gagal dimuat; array kosong = belum ada uang masuk (sah). */
  receipts: Receipt[] | null;
  /**
   * Banyaknya invoice kunjungan ini — `null` bila daftarnya sendiri gagal dimuat.
   *
   * Dipakai HANYA untuk memilih kalimat keadaan kosong: nol invoice berarti belum ada
   * yang bisa dibayar, sedangkan ada invoice tanpa kuitansi berarti tagihannya memang
   * belum dilunasi. Dua keadaan yang menuntut tindakan berbeda, dan satu kalimat
   * "belum ada pembayaran" menyamarkan keduanya.
   */
  invoiceCount: number | null;
}) {
  const rows = receipts ?? [];

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <Banknote aria-hidden className="size-4 text-muted-foreground" />
          Pembayaran diterima
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {receipts ? `${formatNumber(rows.length)} kuitansi` : "—"}
        </span>
      </header>

      {!receipts ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Data pembayaran gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      ) : rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {invoiceCount === 0
            ? "Kunjungan ini belum menerbitkan tagihan, jadi belum ada yang bisa dibayar."
            : "Belum ada pembayaran diterima untuk invoice kunjungan ini."}
        </p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((receipt) => (
            <ReceiptRow key={receipt.id} receipt={receipt} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ReceiptRow({ receipt }: { receipt: Receipt }) {
  const voided = receipt.status === "VOID";

  return (
    <li
      className={cn(
        "border-b border-muted px-4 py-3 last:border-b-0",
        // Kuitansi batal diredam SELURUH barisnya, bukan hanya dilencanai: pembaca yang
        // memindai kolom angka harus melewatkannya tanpa perlu membaca lencananya.
        voided && "bg-danger-soft/30",
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className={cn("tabular text-[0.85rem] font-medium", voided && "line-through")}>
          {receipt.docNo}
        </p>
        <p className={cn("tabular text-sm font-medium", voided && "line-through")}>
          {formatCurrency(receipt.totalAmount)}
        </p>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        {voided ? <Badge variant="danger">Dibatalkan</Badge> : null}
        {/* Tunai dan transfer DIPISAH, bukan digabung jadi satu total: keduanya berakhir
            di tempat yang berbeda — tunai ikut setoran sales dan dihitung ulang saat
            trip ditutup, transfer sudah di rekening. Yang tak cocok saat penutupan
            hampir selalu bagian tunainya. */}
        {receipt.cashAmount > 0 ? (
          <span className="tabular flex items-center gap-1 text-xs text-muted-foreground">
            <Banknote aria-hidden className="size-3 shrink-0" />
            Tunai {formatCurrency(receipt.cashAmount)}
          </span>
        ) : null}
        {receipt.transferAmount > 0 ? (
          <span className="tabular flex items-center gap-1 text-xs text-muted-foreground">
            <Landmark aria-hidden className="size-3 shrink-0" />
            Transfer {formatCurrency(receipt.transferAmount)}
            {/* Nomor referensi transfer adalah satu-satunya cara mencocokkan baris ini
                dengan mutasi rekening; tanpa itu "sudah transfer" tak bisa dibuktikan. */}
            {receipt.transferRef?.trim() ? ` · ref ${receipt.transferRef}` : ""}
          </span>
        ) : null}
      </div>

      <p className="tabular mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        <span>{formatDateTime(receipt.receivedAt, receipt.createdTz)}</span>
        {/* Siapa MENERIMA uangnya — pertanyaan pertama saat setoran tak cocok. */}
        {receipt.receivedByUserName?.trim() ? (
          <span className="flex items-center gap-1">
            <User aria-hidden className="size-3 shrink-0" />
            {receipt.receivedByUserName}
          </span>
        ) : null}
      </p>

      <AllocationList allocations={receipt.allocations} voided={voided} />

      {receipt.notes?.trim() ? (
        <p className="mt-1.5 rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
          {receipt.notes}
        </p>
      ) : null}

      {/* Alasan pembatalan wajib diisi saat mem-void; menampilkannya adalah satu-satunya
          cara owner tahu kenapa uang yang pernah tercatat masuk hilang dari hitungan. */}
      {voided ? (
        <p className="mt-1.5 rounded-md border border-danger/30 bg-danger-soft px-2.5 py-1.5 text-xs text-danger-strong">
          Dibatalkan
          {receipt.voidedByUserName?.trim() ? ` oleh ${receipt.voidedByUserName}` : ""}
          {receipt.voidedAt ? ` · ${formatDateTime(receipt.voidedAt, receipt.createdTz)}` : ""}
          {receipt.voidReason?.trim() ? `: ${receipt.voidReason}` : "."}
        </p>
      ) : null}
    </li>
  );
}

/**
 * Ke mana uang kuitansi ini pergi — SELURUH alokasinya, satu baris per invoice.
 *
 * Daftar kosong tetap berbicara: kuitansi tanpa alokasi berarti uang yang diterima
 * belum ditautkan ke tagihan mana pun, dan itu keadaan yang harus terlihat, bukan
 * ketiadaan yang tak dirender.
 */
function AllocationList({
  allocations,
  voided,
}: {
  allocations: ReceiptAllocation[];
  voided: boolean;
}) {
  if (allocations.length === 0) {
    return (
      <p className="mt-1.5 text-xs text-hint">
        Belum dialokasikan ke invoice mana pun.
      </p>
    );
  }

  return (
    <ul className="mt-1.5 flex flex-col gap-1">
      {allocations.map((allocation) => (
        <li
          key={allocation.invoiceId}
          className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-muted px-2.5 py-1.5"
        >
          <ArrowRight aria-hidden className="size-3 shrink-0 text-muted-foreground" />
          <span className={cn("tabular text-xs font-medium", voided && "line-through")}>
            {/* Nomor invoice bisa tak ikut (`invoiceDocNo` opsional di DTO); id mentah
                lebih berguna daripada baris tanpa identitas — ia masih bisa dicari. */}
            {allocation.invoiceDocNo ?? allocation.invoiceId}
          </span>
          <span className={cn("tabular text-xs text-muted-foreground", voided && "line-through")}>
            {formatCurrency(allocation.allocatedAmount)}
          </span>
          {allocation.invoiceStatus ? (
            <InvoiceStatusBadge status={allocation.invoiceStatus} className="ml-auto shrink-0" />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
