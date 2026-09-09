import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, View } from "react-native";
import { formatCurrency, formatDateTime, parseCurrency } from "@anekasnack/format";
import { ringkasanPiutang, umurSinkronPiutang } from "@/src/shared/lib/receivable-label";
import type { PenyegaranLapangan } from "@/src/shared/lib/field-refresh";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, DataRow, SectionTitle } from "@/src/shared/ui/Card";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { ListRow } from "@/src/shared/ui/ListRow";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { failureMessage } from "@/src/shared/lib/failure-message";
import { PaymentForm } from "../components/PaymentForm";
import {
  useLastSyncedAt,
  useOutletsWithReceivable,
  useOutstandingInvoices,
  useReceiptsOfOutlet,
} from "../hooks";
import { FieldMutationError, submitPayment } from "../mutations";
import { EMPTY_PAYMENT_DRAFT, type PaymentDraft } from "../types";

/**
 * Pintu pembayaran DI LUAR kunjungan (§8.5, J12) — sales menyapu piutang lama tanpa singgah
 * resmi.
 *
 * <b>Kenapa ia berdiri sendiri, bukan menumpang layar kunjungan.</b> Yang dibayar di sini
 * kerap tagihan dari trip yang sudah lewat, dan orang yang menyerahkan uangnya belum tentu
 * sedang dikunjungi hari ini — kadang ia menyusul sales di jalan, kadang menelepon lalu
 * mentransfer. Memaksa check-in lebih dulu berarti mengarang kunjungan yang tak pernah
 * terjadi, dan kunjungan karangan itu akan ikut terhitung sebagai outlet yang didatangi.
 *
 * Kuitansinya karena itu lahir <b>tanpa `activityId`</b>. Yang tetap wajib adalah trip: uang
 * lapangan selalu lahir di dalam sebuah perjalanan, dan itulah yang membuatnya ikut
 * rekonsiliasi setoran.
 *
 * <b>Dua langkah dalam satu layar</b> — pilih outlet, lalu isi. Bukan dua rute: yang dipilih
 * di langkah pertama cuma satu id, dan rute kedua akan menuntut id itu dititipkan lewat URL
 * lalu dipulihkan — pemulihan yang bisa gagal, demi state yang tak pernah perlu bertahan.
 */
export function OutletPaymentScreen({ penyegaran }: { penyegaran: PenyegaranLapangan }) {
  const { data: outlets } = useOutletsWithReceivable();
  const syncedAt = useLastSyncedAt();
  const [outletId, setOutletId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PaymentDraft>(EMPTY_PAYMENT_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const { data: invoices } = useOutstandingInvoices(outletId);
  const { data: receipts } = useReceiptsOfOutlet(outletId);

  const selectedOutlet = outlets.find((row) => row.outletId === outletId);
  const total = parseCurrency(draft.cashAmount) + parseCurrency(draft.transferAmount);

  /**
   * Sisa SELURUH tagihan yang dipilih — batas atas yang sah untuk pembayaran ini.
   *
   * <b>Pagarnya SAMA dengan layar pembayaran di dalam kunjungan</b> (25 Agu 2026), dan itu
   * bukan kerapian: keduanya memanggil usecase yang sama, jadi layar yang pagarnya lebih
   * longgar hanya memindahkan penolakan dari layar ke lemparan usecase — sesudah sales
   * menekan tombol terakhir di depan orang yang menyerahkan uangnya.
   *
   * Kelebihan bayar ditolak server dan tak punya tempat penampungan mana pun sejak saldo
   * kredit outlet dicabut; menerimanya berarti uang yang mengantre berhari-hari lalu gagal
   * permanen di ujung.
   */
  const remaining = useMemo(
    () =>
      draft.selectedInvoiceIds.reduce((sum, invoiceId) => {
        const invoice = invoices.find((row) => row.id === invoiceId);
        return sum + (invoice?.outstandingAmount ?? 0);
      }, 0),
    [draft.selectedInvoiceIds, invoices],
  );

  const ready =
    outletId != null && draft.selectedInvoiceIds.length > 0 && total > 0 && total <= remaining;

  /**
   * Kenapa tombolnya mati; `null` bila memang sudah bisa dikirim.
   *
   * DIKATAKAN, bukan cuma dimatikan: tombol mati tanpa sebab adalah tombol yang dicoba
   * berkali-kali. Ia juga yang membedakan tiga sebab yang tampak sama dari luar.
   */
  const blocker = ready
    ? null
    : draft.selectedInvoiceIds.length === 0
      ? "Pilih dulu tagihan yang dibayar."
      : total <= 0
        ? "Isi dulu nominal yang diterima."
        : `Jumlah pembayaran melebihi sisa tagihan yang dipilih (${formatCurrency(remaining)}).`;

  const back = useCallback(() => {
    setOutletId(null);
    setDraft(EMPTY_PAYMENT_DRAFT);
    setError(null);
    setDone(null);
  }, []);

  function submit() {
    if (!outletId) return;
    setError(null);
    setSaving(true);
    try {
      submitPayment({
        /*
         * TANPA kunjungan, dan itu inti pintu ini. Mengisinya dengan kunjungan terdekat akan
         * menempelkan uang ke kedatangan yang tak pernah terjadi — dan riwayat kunjungan itu
         * lalu memajang pembayaran yang bukan miliknya.
         */
        activityId: null,
        outletId,
        selectedInvoiceIds: draft.selectedInvoiceIds,
        cashAmount: parseCurrency(draft.cashAmount),
        transferAmount: parseCurrency(draft.transferAmount),
        transferRef: draft.transferRef.trim() || null,
        notes: draft.notes.trim() || null,
        evidenceUris: draft.photoUris,
      });
      setDraft(EMPTY_PAYMENT_DRAFT);
      setDone(
        "Pembayaran tercatat di perangkat. Nomor kuitansinya terbit begitu catatan ini terkirim ke kantor.",
      );
    } catch (err) {
      setError(
        err instanceof FieldMutationError
          ? err.message
          : failureMessage(err, "Pembayaran gagal dicatat. Coba lagi."),
      );
    } finally {
      setSaving(false);
    }
  }

  /* ── Langkah 1: pilih outlet ───────────────────────────────────────────────── */

  if (!outletId) {
    return (
      <Screen
        refreshControl={
          <RefreshControl refreshing={penyegaran.refreshing} onRefresh={penyegaran.refresh} />
        }
      >
        {penyegaran.error ? <Banner tone="warning" message={penyegaran.error} /> : null}

        <SectionTitle
          judul="Outlet yang masih menunggak"
          keterangan="Menagih di luar kunjungan — kuitansinya tidak menempel pada kunjungan mana pun."
        />

        {/*
          Umur potret sinkron (UC-S-22 A1), dan ia berdiri DI ATAS daftar, bukan di kaki layar:
          yang membacanya sedang memutuskan siapa didatangi, dan keterangan di bawah daftar
          baru terbaca setelah keputusan itu diambil. Tarik-untuk-menyegarkan dan banner galat
          yang sudah ada tidak menggantikannya — keduanya mengabarkan KEJADIAN, sedangkan yang
          dicari di sini adalah KEADAAN: berumur berapa yang sedang saya baca.
        */}
        <Text size="xs" className="text-hint">
          {umurSinkronPiutang(syncedAt)}
        </Text>

        {outlets.length === 0 ? (
          /*
           * Keadaan kosong MENJELASKAN sebabnya. Daftar yang diam di sini punya dua sebab yang
           * terbaca sama — tidak ada tunggakan, atau tagihannya belum tersalin ke perangkat —
           * dan hanya yang kedua yang bisa diperbaiki sales.
           */
          <EmptyState
            icon="check-circle"
            tone="success"
            pesan="Tidak ada tagihan beredar di perangkat ini. Bila outlet baru saja ditagihkan, tarik layar ini ke bawah selagi ada jaringan."
          />
        ) : (
          <View className="gap-2">
            {outlets.map((outlet) => (
              /*
                `ListRow` sengaja BUKAN komponen yang bisa ditekan — ia kartu presentasional,
                dipakai juga di tempat yang memang tidak menuju ke mana-mana. Yang membuatnya
                bisa dibuka adalah pembungkus di sini, pola yang sama dengan `Aksi` di tab Trip.
              */
              <Pressable
                key={outlet.outletId}
                accessibilityRole="button"
                onPress={() => {
                  setOutletId(outlet.outletId);
                  setDone(null);
                  setError(null);
                }}
                className="active:opacity-70"
              >
                <ListRow
                  icon="home"
                  // Yang sudah lewat jatuh tempo dibedakan juga oleh NADA, bukan hanya oleh
                  // kalimatnya: daftar ini dipindai sekilas sebelum sales memilih rute
                  // penagihan, dan pembedaan yang hanya ada di teks kecil tidak ikut terpindai.
                  tone={outlet.terlambat ? "danger" : "primary"}
                  label={outlet.outletName}
                  /*
                    Jatuh tempo TERLAMA ikut disebut (UC-S-22 langkah 2), bukan hanya cacah &
                    nilai: yang membedakan outlet yang perlu didatangi hari ini dari yang bisa
                    menunggu adalah tanggalnya, bukan besar tunggakannya.
                  */
                  keterangan={ringkasanPiutang(
                    outlet.invoiceCount,
                    outlet.dueDateTerlama,
                    outlet.terlambat,
                  )}
                  chevron
                  kanan={
                    <Text size="base" className="font-bold text-foreground">
                      {formatCurrency(outlet.outstandingAmount)}
                    </Text>
                  }
                />
              </Pressable>
            ))}
          </View>
        )}
      </Screen>
    );
  }

  /* ── Langkah 2: isi pembayaran ─────────────────────────────────────────────── */

  return (
    <Screen
      aksi={
        <>
          {/*
            Sebabnya berdiri TEPAT DI ATAS tombolnya, ikut lengket: keterangan yang tinggal di
            tengah layar tak pernah terbaca orang yang sedang menekan tombol di dasar.
          */}
          {blocker ? (
            <Text size="xs" className="text-danger-strong">
              {blocker}
            </Text>
          ) : null}

          <Button
            label="Catat pembayaran"
            iconLeft="check"
            disabled={!ready}
            loading={saving}
            loadingLabel="Menyimpan…"
            onPress={submit}
          />
          <Button label="Pilih outlet lain" variant="ghost" iconLeft="arrow-left" onPress={back} />
        </>
      }
      refreshControl={
        <RefreshControl refreshing={penyegaran.refreshing} onRefresh={penyegaran.refresh} />
      }
    >
      <SectionTitle
        judul={selectedOutlet?.outletName ?? "Outlet"}
        keterangan="Pembayaran di luar kunjungan — tetap tercatat pada trip yang sedang berjalan."
      />

      {done ? <Banner tone="success" icon="check-circle" message={done} /> : null}
      {error ? <Banner tone="danger" message={error} /> : null}

      <PaymentForm invoices={invoices} value={draft} onChange={setDraft} />

      {receipts.length > 0 ? (
        <View className="gap-2">
          <SectionTitle
            judul="Pembayaran terakhir"
            keterangan="Yang tercatat di perangkat ini untuk outlet tersebut."
          />
          {/*
            DIBATASI lima kartu terbaru — aturan yang sama dengan riwayat titipan. Daftar
            penuh di bawah isian membuat tombol kirim terdorong jauh ke bawah, tepat ketika
            yang dicari sales adalah tombol itu.
          */}
          {receipts.slice(0, 5).map((receipt) => (
            <Card key={receipt.id}>
              <DataRow
                label={receipt.docNo || "Kuitansi belum bernomor"}
                nilai={formatCurrency(receipt.totalAmount)}
                catatan={
                  receipt.receivedAt
                    ? formatDateTime(receipt.receivedAt, receipt.createdTz)
                    : undefined
                }
                pemisah={false}
              />
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
