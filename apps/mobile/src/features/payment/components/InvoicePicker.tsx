import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { formatCurrency, formatDate } from "@anekasnack/format";
import type { Invoice } from "@anekasnack/types";
import { Text } from "@/src/shared/ui/Text";
import { cn } from "@/src/shared/lib/cn";

/**
 * Daftar tagihan beredar sebuah outlet, bisa dipilih lebih dari satu.
 *
 * <b>Tagihan yang lahir di perangkat IKUT, dan mengaku belum bernomor.</b> Justru itu yang
 * membuat pembayaran bisa dicatat tanpa sinyal: slip direct sale menerbitkan invoicenya
 * seketika, dan outlet membayarnya di detik yang sama. Nomor karangan akan dibacakan ke
 * pemilik toko lalu tidak cocok dengan apa pun di kantor, jadi yang dipajang adalah
 * pernyataan bahwa nomornya memang belum ada.
 *
 * <b>Yang ditawarkan adalah SISA, bukan nilai tagihan.</b> Tagihan yang sudah dibayar
 * separuh menyebut keduanya — sisa di atas, nilai penuhnya sebagai keterangan — sebab yang
 * dihitung sales di depan pemilik toko adalah sisanya, sementara yang diingat pemilik toko
 * adalah angka di kertas yang dulu diterimanya.
 */
export function InvoicePicker({
  invoices,
  selectedIds,
  onToggle,
  disabled = false,
}: {
  invoices: Invoice[];
  selectedIds: string[];
  onToggle: (invoiceId: string) => void;
  disabled?: boolean;
}) {
  return (
    <View className="gap-2">
      {invoices.map((invoice) => {
        const selected = selectedIds.includes(invoice.id);
        const outstanding = invoice.outstandingAmount ?? 0;
        const partlyPaid = (invoice.paidAmount ?? 0) > 0;

        return (
          <Pressable
            key={invoice.id}
            onPress={() => !disabled && onToggle(invoice.id)}
            disabled={disabled}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected, disabled }}
            className={cn(
              "flex-row items-center gap-3 rounded-xl border p-3",
              selected ? "border-primary bg-primary/5" : "border-border bg-card",
              disabled && "opacity-60",
            )}
          >
            <View
              className={cn(
                "h-6 w-6 items-center justify-center rounded-md border",
                selected ? "border-primary bg-primary" : "border-border bg-background",
              )}
            >
              {selected ? <Feather name="check" size={14} color="#fff" /> : null}
            </View>

            <View className="flex-1 gap-0.5">
              <Text size="base" className="font-semibold text-foreground">
                {invoice.docNo || "Tagihan belum bernomor"}
              </Text>
              <Text size="xs" className="text-muted-foreground">
                {invoice.docNo
                  ? invoice.issuedAt
                    ? `Terbit ${formatDate(invoice.issuedAt, invoice.createdTz)}`
                    : "Tanggal terbit tidak diketahui"
                  : /* Bukan sekadar tanggal yang hilang: dokumen ini memang belum pernah
                       dilihat kantor, dan nomornya baru terbit saat antreannya naik. */
                    "Baru dicatat di perangkat — nomornya terbit saat terkirim"}
              </Text>
            </View>

            <View className="items-end gap-0.5">
              <Text size="base" className="font-bold text-foreground">
                {formatCurrency(outstanding)}
              </Text>
              {partlyPaid ? (
                <Text size="xs" className="text-hint">
                  sisa dari {formatCurrency(invoice.totalAmount)}
                </Text>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
