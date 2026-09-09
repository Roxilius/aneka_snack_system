import { useMemo } from "react";
import { View } from "react-native";
import { allocateReceiptFifo } from "@anekasnack/calc";
import { formatCurrency, groupDigits, parseCurrency } from "@anekasnack/format";
import type { Invoice } from "@anekasnack/types";
import { Banner } from "@/src/shared/ui/Banner";
import { BarRingkasan } from "@/src/shared/ui/BarRingkasan";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { Input } from "@/src/shared/ui/Input";
import { PhotoEvidence } from "@/src/shared/ui/PhotoEvidence";
import { Text } from "@/src/shared/ui/Text";
import { InvoicePicker } from "./InvoicePicker";
import type { PaymentDraft } from "../types";

/**
 * Isian pembayaran — dipakai KEDUA pintu (langkah kunjungan & menu tingkat trip).
 *
 * <b>Kenapa satu komponen untuk dua layar.</b> Yang membedakan kedua pintu hanyalah dari mana
 * outletnya datang dan apakah ada `activityId` yang menempel; aturan uangnya — apa yang boleh
 * dipilih, berapa yang boleh diterima, kapan foto wajib — sama persis. Dua salinan akan
 * menyimpang pada aturan yang paling jarang diuji, dan yang menyimpang di sana adalah UANG.
 *
 * <b>Terkendali penuh</b> (`value` + `onChange`): pemiliknya layar, sebab layar itulah yang
 * menyimpan draf ke SQLite. Komponen yang menyimpan state-nya sendiri akan kehilangan
 * isiannya begitu sistem membunuh aplikasi saat kamera dibuka — persis keadaan yang paling
 * sering terjadi di sini.
 */
export function PaymentForm({
  invoices,
  value,
  onChange,
  disabled = false,
  walkIn = false,
}: {
  invoices: Invoice[];
  value: PaymentDraft;
  onChange: (next: PaymentDraft) => void;
  disabled?: boolean;
  /**
   * Penjualan di depan van (26 Agu 2026) — pemilih tagihan HILANG di sini.
   *
   * Bukan disembunyikan demi kerapian: walk-in hanya punya SATU tagihan, yaitu tagihan
   * penjualan itu sendiri, dan pemilih yang menawarkan satu kotak centang menuntut ketukan
   * yang jawabannya sudah pasti — di depan pembeli yang sedang menunggu kembaliannya. Yang
   * menggantikannya adalah baris keterangan yang MENYEBUT angka yang harus diterima, sebab
   * itulah satu-satunya hal yang benar-benar dibaca sales di sana.
   */
  walkIn?: boolean;
}) {
  const cash = parseCurrency(value.cashAmount);
  const transfer = parseCurrency(value.transferAmount);
  const total = cash + transfer;

  const selected = useMemo(
    () => invoices.filter((invoice) => value.selectedInvoiceIds.includes(invoice.id)),
    [invoices, value.selectedInvoiceIds],
  );
  const selectedOutstanding = selected.reduce(
    (sum, invoice) => sum + (invoice.outstandingAmount ?? 0),
    0,
  );

  /*
   * Pratinjau alokasi lewat `@anekasnack/calc`, bukan hitungan layar.
   *
   * Angka inilah yang dibacakan sales ke pemilik toko ("yang ini lunas, yang itu sisa
   * sekian"), dan server membaginya dengan aturan yang sama persis. Dua rumus akan menyimpang
   * tepat pada pembayaran yang PERSIS melunasi satu tagihan — dan yang menyimpang di sana
   * bukan totalnya melainkan tagihan MANA yang dinyatakan lunas.
   */
  const allocation = useMemo(
    () =>
      allocateReceiptFifo(
        selected.map((invoice) => ({
          invoiceId: invoice.id,
          issuedAt: invoice.issuedAt ?? "",
          outstanding: invoice.outstandingAmount ?? 0,
        })),
        Math.min(total, selectedOutstanding),
      ),
    [selected, total, selectedOutstanding],
  );

  const invoiceLabel = (invoiceId: string) =>
    invoices.find((invoice) => invoice.id === invoiceId)?.docNo || "Tagihan belum bernomor";

  const overpaid = total > selectedOutstanding;

  return (
    <View className="gap-4">
      <View className="gap-2">
        <SectionTitle
          judul={walkIn ? "Yang harus dibayar" : "Tagihan yang dibayar"}
          keterangan={
            walkIn
              ? "Penjualan di van wajib dibayar lunas sekaligus — sisanya tidak bisa ditagih belakangan."
              : "Boleh lebih dari satu. Uangnya dibagikan ke tagihan tertua lebih dulu."
          }
        />
        {invoices.length === 0 ? (
          /*
           * Keadaan kosong MENJELASKAN sebabnya, tidak dibiarkan terbaca sebagai gagal muat:
           * outlet tanpa tagihan beredar memang tak punya apa pun untuk dibayar hari ini.
           */
          <EmptyState
            icon="check-circle"
            tone="success"
            pesan={
              walkIn
                ? "Penjualan ini sudah lunas — tidak ada lagi yang perlu diterima."
                : "Tidak ada tagihan beredar di outlet ini. Semua sudah lunas."
            }
          />
        ) : walkIn ? (
          /*
           * Satu baris keterangan, bukan pemilih: tagihannya sudah pasti yang ini. `docNo`
           * dipajang apa adanya — kosong pada tagihan yang lahir tanpa sinyal, dan layar
           * MENGATAKANNYA alih-alih mengarang nomor yang akan dibacakan ke pembeli lalu tidak
           * cocok dengan apa pun di kantor.
           */
          <Card>
            {invoices.map((invoice) => (
              <View key={invoice.id} className="flex-row items-center justify-between gap-3">
                <Text size="sm" className="text-muted-foreground">
                  {invoice.docNo || "Tagihan belum bernomor"}
                </Text>
                <Text size="lg" className="font-bold text-foreground">
                  {formatCurrency(invoice.outstandingAmount ?? 0)}
                </Text>
              </View>
            ))}
          </Card>
        ) : (
          <InvoicePicker
            invoices={invoices}
            selectedIds={value.selectedInvoiceIds}
            disabled={disabled}
            onToggle={(invoiceId) =>
              onChange({
                ...value,
                selectedInvoiceIds: value.selectedInvoiceIds.includes(invoiceId)
                  ? value.selectedInvoiceIds.filter((id) => id !== invoiceId)
                  : [...value.selectedInvoiceIds, invoiceId],
              })
            }
          />
        )}
      </View>

      {invoices.length > 0 ? (
        <View className="gap-2">
          <SectionTitle
            judul="Uang yang diterima"
            keterangan="Tunai dan transfer boleh bercampur dalam satu kuitansi."
          />
          <Card>
            <Input
              label="Tunai"
              // Ikon menggambarkan PERISTIWANYA, bukan mata uangnya — lihat `shared/ui/IconBadge`.
              icon="credit-card"
              keyboardType="number-pad"
              placeholder="0"
              editable={!disabled}
              // Uang = INTEGER Rupiah. Pemisah ribuan hanya lapisan tampilan.
              value={groupDigits(value.cashAmount)}
              onChangeText={(text) =>
                onChange({ ...value, cashAmount: String(parseCurrency(text)) })
              }
            />

            <Input
              label="Transfer"
              icon="repeat"
              keyboardType="number-pad"
              placeholder="0"
              editable={!disabled}
              value={groupDigits(value.transferAmount)}
              onChangeText={(text) =>
                onChange({ ...value, transferAmount: String(parseCurrency(text)) })
              }
            />

            {/*
              Nomor referensi & foto muncul HANYA bila ada transfer. Isian yang selalu
              terpajang lalu ditolak diam-diam pada kuitansi tunai membuat sales mengira foto
              wajib untuk semua pembayaran — dan tak ada yang bisa difoto pada uang tunai yang
              barusan masuk kantong.
            */}
            {transfer > 0 ? (
              <>
                <Input
                  label="Nomor referensi transfer"
                  icon="hash"
                  placeholder="mis. BCA-20260824-12345"
                  editable={!disabled}
                  value={value.transferRef}
                  onChangeText={(text) => onChange({ ...value, transferRef: text })}
                />
                <PhotoEvidence
                  title="Foto bukti transfer"
                  required
                  hint="Wajib minimal satu. Fotonya tersimpan di perangkat dan terunggah sendiri begitu ada jaringan."
                  value={value.photoUris}
                  onChange={(uris) => onChange({ ...value, photoUris: uris })}
                />
              </>
            ) : null}

            <Input
              label="Catatan (opsional)"
              icon="edit-3"
              placeholder="mis. dibayar oleh pemilik toko langsung"
              editable={!disabled}
              value={value.notes}
              onChangeText={(text) => onChange({ ...value, notes: text })}
            />
          </Card>
        </View>
      ) : null}

      {overpaid ? (
        <Banner
          tone="warning"
          icon="alert-triangle"
          title="Melebihi sisa tagihan"
          message={`Sisa tagihan yang dipilih ${formatCurrency(selectedOutstanding)}, sedangkan yang diterima ${formatCurrency(total)}. Pilih tagihan lain atau kurangi nominalnya — kelebihan bayar tidak bisa disimpan sebagai saldo.`}
        />
      ) : null}

      {allocation.allocations.length > 0 ? (
        <View className="gap-2">
          <SectionTitle
            judul="Uangnya akan menutup"
            keterangan="Tagihan tertua lebih dulu — sama dengan pembagian di kantor."
          />
          <Card>
            {allocation.allocations.map((line) => (
              <View key={line.invoiceId} className="flex-row items-center justify-between gap-3">
                <View className="flex-1 gap-0.5">
                  <Text size="base" className="font-semibold text-foreground">
                    {invoiceLabel(line.invoiceId)}
                  </Text>
                  <Text size="xs" className="text-muted-foreground">
                    {line.status === "PAID"
                      ? "Lunas setelah pembayaran ini"
                      : `Masih bersisa ${formatCurrency(line.remainingOutstanding)}`}
                  </Text>
                </View>
                <Text size="base" className="font-bold text-foreground">
                  {formatCurrency(line.allocatedAmount)}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {total > 0 ? (
        <BarRingkasan
          icon="credit-card"
          tone={overpaid ? "warning" : "netral"}
          judul={`${formatCurrency(total)} akan dicatat`}
          keterangan={
            transfer > 0
              ? `Tunai ${formatCurrency(cash)} · transfer ${formatCurrency(transfer)}`
              : "Seluruhnya tunai — uang ini ikut dihitung saat setoran trip ditutup."
          }
        />
      ) : null}
    </View>
  );
}
