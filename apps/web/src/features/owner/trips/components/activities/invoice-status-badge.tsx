import type { InvoiceStatus } from "@anekasnack/types";
import { Badge } from "@/components/ui/badge";
import { INVOICE_STATUS_LABEL } from "../../selectors";

/**
 * Nada per status invoice.
 *
 * `UNPAID` dan `PARTIAL` berbagi nada peringatan dengan sengaja: keduanya berarti uang
 * yang masih di luar, dan membedakannya secara warna memberi kesan yang satu lebih aman
 * daripada yang lain. Yang membedakan keduanya adalah angka sisa tagihan di sebelahnya,
 * bukan warnanya. `VOID` justru diredam — invoice batal bukan urgensi, ia hanya riwayat
 * yang tak boleh hilang.
 */
const INVOICE_STATUS_VARIANT = {
  UNPAID: "warning",
  PARTIAL: "warning",
  PAID: "success",
  VOID: "muted",
} as const;

/**
 * Status invoice sebagai lencana — dipakai DUA kartu: baris di kartu invoice, dan baris
 * alokasi di kartu kuitansi (satu kuitansi menyebut status tiap invoice yang dilunasinya).
 *
 * Satu komponen, bukan dua salinan: kedua tempat itu menyatakan hal yang persis sama
 * tentang dokumen yang sama, dan dua peta warna yang menyimpang akan membuat invoice
 * yang sama terbaca "lunas" di satu kartu dan "belum dibayar" di kartu tepat di bawahnya.
 */
export function InvoiceStatusBadge({
  status,
  className,
}: {
  status: InvoiceStatus;
  className?: string;
}) {
  return (
    <Badge variant={INVOICE_STATUS_VARIANT[status]} className={className}>
      {INVOICE_STATUS_LABEL[status]}
    </Badge>
  );
}
