import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import type { Quotation, StockCondition } from "@anekasnack/types";
import type { PenyegaranLapangan } from "@/src/shared/lib/field-refresh";
import { cn } from "@/src/shared/lib/cn";
import { failureMessage } from "@/src/shared/lib/failure-message";
import { PRODUK_TANPA_NAMA } from "@/src/shared/lib/product-label";
import { LABEL_KONDISI } from "@/src/shared/lib/stock-condition";
import {
  isVisitLocked,
  langkahBerikutnya,
  langkahKunjungan,
  paramLangkah,
  ruteHub,
  type VisitState,
  type VisitStepId,
} from "@/src/shared/lib/visit-flow";
import { Banner } from "@/src/shared/ui/Banner";
import { BilahLangkah } from "@/src/shared/ui/BilahLangkah";
import { Button } from "@/src/shared/ui/Button";
import { Card, DataRow, SectionTitle } from "@/src/shared/ui/Card";
import { ConfirmDialog } from "@/src/shared/ui/ConfirmDialog";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { EvidencePhotos } from "@/src/shared/ui/EvidencePhotos";
import { Input } from "@/src/shared/ui/Input";
import { IsianJumlah } from "@/src/shared/ui/IsianJumlah";
import { PemilihKondisi } from "@/src/shared/ui/PemilihKondisi";
import { PhotoEvidence } from "@/src/shared/ui/PhotoEvidence";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import type { VisitSwap } from "@/src/db/read/visit-docs";
import {
  useActivity,
  useDraft,
  useHasOutstandingInvoice,
  useOutletQuotations,
  useProductNames,
  useVanStock,
  useVisitDocs,
} from "../hooks";
import { FieldMutationError, submitSwap } from "../mutations";
import { DRAF_SWAP_KOSONG, KONDISI_AWAL, type SwapDraft, type SwapDraftRow } from "../types";

/**
 * Langkah 4 — TUKAR BARANG (§11.5), opsional, berdiri SEBELUM pembayaran.
 *
 * <b>Yang ditukar adalah barang yang UANGNYA SUDAH MASUK.</b> Dua sumbernya: retur penjualan
 * langsung, dan kelebihan retur konsinyasi yang ditolak layar Balance stock karena akan
 * mengurangi tagihan atas uang yang sudah diterima. Karena itu <b>tak ada satu pun angka
 * rupiah di layar ini</b> — swap tidak menyentuh tagihan apa pun, dan angka rupiah yang
 * terpajang di sini hanya akan membuat penukaran terbaca sebagai transaksi.
 *
 * <b>Urutannya sebelum pembayaran bukan selera:</b> barang dibereskan lebih dulu, uang ditagih
 * belakangan. Menagih sebelum swap berarti sales menghitung uang atas keadaan barang yang
 * masih akan berubah di langkah berikutnya.
 *
 * <b>Ia punya pasangan RINGKASAN</b> (`?ringkas=1`), berbeda dari checkout: penukaran
 * meninggalkan dokumen yang masih akan ditanyakan pemilik toko, dan sesudah dikirim masih ada
 * "sesudahnya" — pembayaran dan penutupan kunjungan.
 *
 * <b>Bentuk yang paling LAZIM adalah yang kosong.</b> Kebanyakan kunjungan tak menukar apa
 * pun, jadi tombol yang selalu berdiri di dasar adalah "Lewati" — bukan tombol kirim yang
 * mati menunggu isian yang tak akan pernah diisi.
 */
export function SwapScreen({
  outletId,
  activityId,
  ringkas,
  penyegaran,
}: {
  outletId: string;
  activityId: string;
  /** Langkah RINGKASAN — layar yang sama, ditandai `ringkas=1` di URL. */
  ringkas: boolean;
  penyegaran: PenyegaranLapangan;
}) {
  const router = useRouter();
  const { data: kunjungan } = useActivity(activityId);
  const { data: slipOutlet } = useOutletQuotations(outletId);
  const produk = useProductNames();
  const saldoVan = useVanStock();
  const dokumen = useVisitDocs(activityId, outletId);
  /*
   * Tagihan beredar dibaca DI SINI walau layar ini tak menagih apa pun: bilah roadmap dirakit
   * dari SATU keadaan kunjungan, dan langkah yang tak disebut keadaan itu bukan cuma hilang
   * dari bilahnya — ia juga DILEWATI `langkahBerikutnya`. Tanpa pembacaan ini, "Lewati" dari
   * sini melompati Pembayaran langsung ke Checkout.
   */
  const adaTagihanBeredar = useHasOutstandingInvoice(outletId);

  const [draf, setDraf] = useState<SwapDraft>(DRAF_SWAP_KOSONG);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [konfirmasiKirim, setKonfirmasiKirim] = useState(false);
  const [konfirmasiKosongkan, setKonfirmasiKosongkan] = useState(false);

  /*
   * Kunjungan yang sudah DITUTUP membuat layar ini baca-saja. Aturannya menyalin
   * `isVisitLocked` yang sama dengan lima layar langkah lain — kalau masing-masing
   * menghitungnya sendiri, ada layar yang memajang form untuk kunjungan yang sudah selesai.
   */
  const riwayat = kunjungan != null && isVisitLocked(kunjungan);
  const terkirim = dokumen.swaps;
  /** Ringkasan berdiri sendiri sebagai langkah; ia juga bentuk baca-saja setelah kirim. */
  const bacaSaja = riwayat || ringkas;

  const pulihkan = useCallback((payload: unknown) => {
    if (typeof payload !== "object" || payload === null) return;
    const tersimpan = payload as Partial<SwapDraft>;
    setDraf({
      quotationId: typeof tersimpan.quotationId === "string" ? tersimpan.quotationId : "",
      items: Array.isArray(tersimpan.items)
        ? tersimpan.items.flatMap((baris) => {
            if (typeof baris !== "object" || baris === null) return [];
            const isi = baris as Partial<SwapDraftRow>;
            if (typeof isi.productId !== "string") return [];
            return [
              {
                productId: isi.productId,
                qty: typeof isi.qty === "string" ? isi.qty : "",
                returnedCondition: kondisiSah(isi.returnedCondition),
              },
            ];
          })
        : [],
      notes: typeof tersimpan.notes === "string" ? tersimpan.notes : "",
      photoUris: Array.isArray(tersimpan.photoUris) ? tersimpan.photoUris : [],
    });
  }, []);

  const { buang: buangDraf } = useDraft(activityId, "swap", draf, pulihkan, {
    /*
     * Penunjuk langkah tidak ditulis di mode ringkasan maupun riwayat: ia menjawab "sales
     * berhenti di mana", dan langkah yang tuntas bukan tempat berhenti.
     */
    catatLangkah: !bacaSaja,
    enabled: !bacaSaja,
  });

  /** Slip yang sedang dipilih; baku slip TERBARU outlet ini. */
  const slipTerpilih = useMemo(
    () => slipOutlet.find((slip) => slip.id === draf.quotationId) ?? slipOutlet[0] ?? null,
    [slipOutlet, draf.quotationId],
  );

  const namaProduk = useCallback(
    (productId: string) => produk.get(productId)?.name ?? PRODUK_TANPA_NAMA,
    [produk],
  );
  /**
   * Sisa muatan van, kondisi `GOOD` — batas barang PENGGANTI.
   *
   * `null` (belum tersalin) dijawab `undefined`, bukan 0: `IsianJumlah` yang menerima batas 0
   * akan mematikan tombol tambah pada perangkat yang cuma belum menyalin saldonya, dan sales
   * yang vannya penuh tak punya cara memaksanya.
   */
  const sisaVan = useCallback(
    (productId: string) => saldoVan?.get(productId) ?? (saldoVan ? 0 : undefined),
    [saldoVan],
  );

  /** Baris yang benar-benar akan dikirim — yang jumlahnya kosong atau nol tidak ikut. */
  const barisTerisi = useMemo(
    () =>
      draf.items.flatMap((baris) => {
        const qty = Number.parseInt(baris.qty, 10);
        return Number.isFinite(qty) && qty > 0
          ? [{ productId: baris.productId, qty, returnedCondition: baris.returnedCondition }]
          : [];
      }),
    [draf.items],
  );
  const totalPcs = barisTerisi.reduce((jumlah, baris) => jumlah + baris.qty, 0);
  const adaKetikan =
    draf.items.length > 0 || draf.notes.trim().length > 0 || draf.photoUris.length > 0;

  const keadaan: VisitState = useMemo(
    () => ({
      hasOtherOpenQuotation: false,
      hasBalanceContent: dokumen.balance != null,
      hasQuotationContent: dokumen.slipDibuat != null,
      hasOutstandingInvoice: !riwayat && adaTagihanBeredar,
      hasReceiptContent: dokumen.payments.length > 0,
      /*
       * Layar ini hanya bisa dicapai bila outletnya punya slip, jadi pertanyaannya sudah
       * terjawab — tetapi tetap dibaca dari dokumen, bukan ditulis `true`: pil Swap di mode
       * RIWAYAT muncul karena ada DOKUMEN, dan `true` di sini akan memajangnya pada kunjungan
       * yang tak pernah menukar apa pun.
       */
      hasSwappableQuotation: dokumen.adaSlipUntukSwap,
      /*
       * Draf yang terisi sudah cukup memunculkan langkah ringkasan — pola yang sama dengan
       * layar Stock in slip & Pembayaran. Tanpa itu, tombol "Periksa sebelum kirim" mengantar
       * ke pil yang tidak berdiri di roadmap mana pun.
       */
      hasSwapContent: terkirim.length > 0 || barisTerisi.length > 0,
      /* Jejak checkout — alasannya di `CheckInScreen`. */
      hasCheckoutContent:
        kunjungan?.status === "COMPLETED" && kunjungan.serviceType === "NORMAL",
      isHistory: riwayat,
    }),
    [dokumen, riwayat, adaTagihanBeredar, terkirim.length, barisTerisi.length, kunjungan],
  );

  /*
   * Di mode riwayat SELURUH pil yang tersisa sudah selesai — penyaringnya memang "punya
   * dokumen", dan dokumen yang ada berarti langkahnya sudah dikerjakan. Dihitung dari daftar
   * yang SUDAH tersaring, bukan didaftar sendiri: dua daftar untuk satu jawaban akan
   * menyimpang persis ketika satu langkah disisipkan, dan yang menyimpang diam-diam adalah
   * centangnya.
   */
  const selesai: VisitStepId[] = riwayat
    ? langkahKunjungan(keadaan).map((step) => step.id)
    : terkirim.length > 0
      ? ["check-in", "swap"]
      : ["check-in"];

  const bilah = (
    <BilahLangkah
      aktifId={ringkas ? "swap-summary" : "swap"}
      keadaan={keadaan}
      selesai={selesai}
      outletId={outletId}
      activityId={activityId}
    />
  );

  /** Buka langkah berikutnya; rantai yang habis mengantar kembali ke hub. */
  const lanjut = useCallback(() => {
    const berikutnya = langkahBerikutnya(ringkas ? "swap-summary" : "swap", keadaan);
    if (berikutnya?.route) {
      router.push({
        pathname: berikutnya.route,
        params: paramLangkah(berikutnya, outletId, activityId),
      });
      return;
    }
    router.dismissTo(ruteHub(outletId));
  }, [ringkas, keadaan, router, outletId, activityId]);

  function pilihProduk(productId: string, dipilih: boolean) {
    setError(null);
    setDraf((sebelum) =>
      dipilih
        ? sebelum.items.some((baris) => baris.productId === productId)
          ? sebelum
          : {
              ...sebelum,
              items: [
                ...sebelum.items,
                {
                  productId,
                  qty: "1",
                  /*
                   * MEWARISI kondisi baris terakhir — pola yang sudah dipakai draf penitipan.
                   * Penukaran yang lazim seragam kondisinya, dan baku tetap menuntut satu
                   * ketukan tambahan per produk untuk memilih hal yang persis sama dengan
                   * produk sebelumnya.
                   */
                  returnedCondition:
                    sebelum.items.at(-1)?.returnedCondition ?? KONDISI_AWAL,
                },
              ],
            }
        : { ...sebelum, items: sebelum.items.filter((baris) => baris.productId !== productId) },
    );
  }

  function ubahBaris(productId: string, perubahan: Partial<SwapDraftRow>) {
    setDraf((sebelum) => ({
      ...sebelum,
      items: sebelum.items.map((baris) =>
        baris.productId === productId ? { ...baris, ...perubahan } : baris,
      ),
    }));
  }

  function kirim() {
    if (!slipTerpilih) return;
    setError(null);
    setSaving(true);
    try {
      submitSwap({
        activityId,
        outletId,
        quotationId: slipTerpilih.id,
        items: barisTerisi,
        notes: draf.notes.trim() || null,
        photoUris: draf.photoUris,
      });
      /*
       * Draf dibuang HANYA setelah kirim berhasil. Membuangnya lebih dulu berarti isian yang
       * ditolak usecase — stok van kurang, foto belum diambil — hilang bersama penolakannya,
       * dan sales mengetik ulang dari ingatan.
       */
      buangDraf();
      setDraf(DRAF_SWAP_KOSONG);
      /*
       * Berpindah ke RINGKASAN, tidak langsung ke langkah berikutnya: penukaran adalah
       * dokumen yang masih akan ditanyakan pemilik toko, dan ringkasan adalah tempatnya
       * ditunjukkan.
       */
      router.replace({
        pathname: "/trip/activity/swap",
        params: { outletId, activityId, ringkas: "1" },
      });
    } catch (err) {
      setError(
        err instanceof FieldMutationError
          ? err.message
          : failureMessage(err, "Tukar barang gagal dicatat. Coba lagi."),
      );
    } finally {
      setSaving(false);
    }
  }

  /* ── Ringkasan & riwayat: dokumennya saja ──────────────────────────────────── */

  if (bacaSaja) {
    return (
      <Screen
        lekat={bilah}
        aksi={
          riwayat ? undefined : (
            <Button label="Lanjut" icon="arrow-right" onPress={lanjut} />
          )
        }
      >
        {terkirim.length === 0 ? (
          <EmptyState
            icon="repeat"
            pesan="Kunjungan ini tidak menukar barang apa pun, atau catatannya belum tersalin ke perangkat. Buka tab Sinkron selagi ada jaringan."
          />
        ) : (
          <DaftarSwap items={terkirim} namaProduk={namaProduk} />
        )}
      </Screen>
    );
  }

  /* ── Outlet tanpa satu pun slip: jalan buntu, dikatakan apa adanya ─────────── */

  /*
   * Diperiksa SESUDAH cabang baca-saja, bukan sebelumnya. Slip lama bisa lenyap dari cache
   * (penyegaran hanya membawa 50 terbaru per outlet), dan penukaran yang SUDAH tercatat harus
   * tetap bisa dibuka — layar riwayat yang berkata "outlet ini belum pernah menerima slip"
   * pada kunjungan yang jelas-jelas menukar barang adalah jawaban yang salah.
   */
  if (slipOutlet.length === 0) {
    return (
      <Screen lekat={bilah}>
        <EmptyState
          icon="repeat"
          pesan="Outlet ini belum pernah menerima satu pun stock in slip, jadi tak ada barang yang bisa ditukar. Bila Anda yakin ada, segarkan dulu selagi ada jaringan."
        />
      </Screen>
    );
  }

  /* ── Kunjungan berjalan: isian ─────────────────────────────────────────────── */

  const produkSlip = (slipTerpilih?.items ?? []).map((baris) => baris.productId);

  return (
    <Screen
      lekat={bilah}
      aksi={
        <>
          {barisTerisi.length > 0 ? (
            <Button
              label={`Catat tukar ${formatNumber(totalPcs)} pcs`}
              iconLeft="repeat"
              loading={saving}
              loadingLabel="Menyimpan…"
              onPress={() => {
                setError(null);
                setKonfirmasiKirim(true);
              }}
            />
          ) : null}
          {/*
            "Lewati" SELALU berdiri, termasuk saat isian sudah terisi: menukar barang adalah
            langkah opsional, dan bentuk yang paling lazim adalah yang tak menukar apa pun.
            Tombol yang muncul hanya saat kosong akan hilang tepat ketika sales berubah pikiran.
          */}
          <Button
            label={barisTerisi.length > 0 ? "Lewati tanpa mencatat" : "Lewati"}
            variant={barisTerisi.length > 0 ? "ghost" : "default"}
            icon="arrow-right"
            onPress={lanjut}
          />
          {adaKetikan ? (
            <Button
              label="Kosongkan isian"
              variant="ghost"
              iconLeft="trash-2"
              onPress={() => setKonfirmasiKosongkan(true)}
            />
          ) : null}
        </>
      }
      refreshControl={
        <RefreshControl refreshing={penyegaran.refreshing} onRefresh={penyegaran.refresh} />
      }
    >
      {penyegaran.error ? <Banner tone="warning" message={penyegaran.error} /> : null}
      {error ? <Banner tone="danger" message={error} /> : null}

      <Banner
        tone="info"
        icon="repeat"
        message="Tukar barang tidak mengubah tagihan sama sekali. Yang ditukar adalah barang yang sudah tertagih; barang lama masuk van, barang pengganti keluar."
      />

      {terkirim.length > 0 ? <DaftarSwap items={terkirim} namaProduk={namaProduk} /> : null}

      <SectionTitle
        judul="Slip asal barang"
        keterangan="Barang yang ditukar berasal dari salah satu slip yang pernah diserahkan ke outlet ini — termasuk slip yang perhitungannya sudah selesai."
      />
      <PemilihSlip
        slip={slipOutlet}
        terpilihId={slipTerpilih?.id ?? null}
        onPilih={(id) => setDraf((sebelum) => ({ ...sebelum, quotationId: id, items: [] }))}
      />

      <SectionTitle
        judul="Barang yang ditukar"
        keterangan="Hanya produk yang ada di slip itu. Jumlahnya tidak dibatasi isi slip — berapa banyak yang masih di rak hanya Anda yang tahu."
      />

      {produkSlip.length === 0 ? (
        <EmptyState
          icon="package"
          pesan="Baris slip ini belum tersalin ke perangkat. Segarkan dulu selagi ada jaringan."
        />
      ) : (
        <Card>
          {produkSlip.map((productId, index) => {
            const baris = draf.items.find((row) => row.productId === productId) ?? null;
            const sisa = sisaVan(productId);
            return (
              <View
                key={productId}
                className={cn("gap-2 py-2", index > 0 && "border-t border-border")}
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text size="sm" className="flex-1 font-semibold text-foreground">
                    {namaProduk(productId)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: baris != null }}
                    accessibilityLabel={
                      baris ? `Buang ${namaProduk(productId)}` : `Tukar ${namaProduk(productId)}`
                    }
                    hitSlop={8}
                    onPress={() => pilihProduk(productId, baris == null)}
                  >
                    <Feather
                      name={baris ? "x" : "plus"}
                      size={16}
                      className="text-muted-foreground"
                    />
                  </Pressable>
                </View>

                {baris ? (
                  <>
                    <IsianJumlah
                      label="Jumlah ditukar"
                      nilai={baris.qty}
                      onUbah={(qty) => ubahBaris(productId, { qty })}
                      min={0}
                      /*
                       * Dibatasi sisa muatan van — yang dibatasi adalah barang PENGGANTI, bukan
                       * yang dikembalikan: sales yang mengetik angka melebihi isi vannya akan
                       * menemukan penolakannya setelah memotret dan mengetik catatan.
                       */
                      maks={sisa}
                      keterangan={
                        sisa === undefined
                          ? "Sisa muatan van belum tersalin ke perangkat."
                          : `Pengganti diambil dari van — sisa ${formatNumber(sisa)} pcs`
                      }
                    />
                    <PemilihKondisi
                      nilai={baris.returnedCondition}
                      onUbah={(returnedCondition) =>
                        ubahBaris(productId, { returnedCondition })
                      }
                      untuk={namaProduk(productId)}
                    />
                  </>
                ) : null}
              </View>
            );
          })}
        </Card>
      )}

      <Input
        label="Catatan (opsional)"
        placeholder="mis. kemasan bocor saat dipajang"
        value={draf.notes}
        onChangeText={(notes) => setDraf((sebelum) => ({ ...sebelum, notes }))}
      />

      <PhotoEvidence
        value={draf.photoUris}
        onChange={(photoUris) => setDraf((sebelum) => ({ ...sebelum, photoUris }))}
        title="Foto barang yang ditukar"
        required
        hint="Wajib minimal 1 foto. Tukar barang tidak menggerakkan uang sama sekali, jadi foto ini satu-satunya bukti bahwa barangnya memang ada."
      />

      <ConfirmDialog
        visible={konfirmasiKirim}
        judul="Catat penukaran?"
        pesan={`${formatNumber(barisTerisi.length)} produk (${formatNumber(totalPcs)} pcs) ditukar dari slip ${slipTerpilih?.docNo || "yang dipilih"}. Barang lama masuk van, penggantinya keluar. Tagihan tidak berubah sama sekali, dan catatan ini tidak bisa dibatalkan dari lapangan.`}
        labelKonfirmasi="Catat"
        onKonfirmasi={() => {
          setKonfirmasiKirim(false);
          kirim();
        }}
        onBatal={() => setKonfirmasiKirim(false)}
      />

      <ConfirmDialog
        visible={konfirmasiKosongkan}
        judul="Kosongkan isian?"
        pesan="Barang dan catatan yang sudah diketik akan dibuang. Foto bukti ikut terhapus dari perangkat."
        labelKonfirmasi="Kosongkan"
        merusak
        onKonfirmasi={() => {
          setKonfirmasiKosongkan(false);
          setDraf(DRAF_SWAP_KOSONG);
          buangDraf();
        }}
        onBatal={() => setKonfirmasiKosongkan(false)}
      />
    </Screen>
  );
}

/** Kondisi dari draf tersimpan yang bentuknya tak dikenali dikembalikan ke bakunya. */
function kondisiSah(nilai: unknown): StockCondition {
  return nilai === "GOOD" || nilai === "OBBF" || nilai === "SPOILED" ? nilai : KONDISI_AWAL;
}

/**
 * Pemilih slip asal.
 *
 * Slip yang sudah DITUTUP diberi keterangannya sendiri, bukan disembunyikan: ia justru yang
 * paling lazim dipilih di sini, dan tanpa keterangan sales tak bisa membedakannya dari slip
 * yang barangnya masih menunggu dihitung.
 */
function PemilihSlip({
  slip,
  terpilihId,
  onPilih,
}: {
  slip: Quotation[];
  terpilihId: string | null;
  onPilih: (id: string) => void;
}) {
  return (
    <View className="gap-2">
      {slip.map((baris) => {
        const terpilih = baris.id === terpilihId;
        return (
          <Pressable
            key={baris.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: terpilih }}
            onPress={() => onPilih(baris.id)}
            style={{ minHeight: 44 }}
            className={cn(
              "justify-center gap-0.5 rounded-xl border px-3.5 py-2",
              terpilih ? "border-primary bg-primary-soft" : "border-border bg-card",
            )}
          >
            <Text size="sm" className="font-semibold text-foreground">
              {baris.docNo || "Slip belum bernomor"}
            </Text>
            <Text size="xs" className="text-muted-foreground">
              {[
                baris.createdAt ? formatDateTime(baris.createdAt, baris.createdTz) : null,
                baris.isReturned ? "sudah dihitung" : "belum dihitung",
                `${formatNumber((baris.items ?? []).length)} produk`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Penukaran yang sudah tercatat — dokumen, bukan isian.
 *
 * <b>Tanpa satu pun angka rupiah</b>: swap tak menyentuh tagihan, dan angka yang terpajang di
 * sini hanya akan membuatnya terbaca sebagai transaksi.
 *
 * Nomor SLIP-nya yang dipajang, bukan nomor dokumennya: swap memang tak punya nomor sendiri
 * (§10.B), dan yang dibacakan sales kepada pemilik toko adalah nomor slipnya.
 */
function DaftarSwap({
  items,
  namaProduk,
}: {
  items: VisitSwap[];
  namaProduk: (productId: string) => string;
}) {
  return (
    <View className="gap-3">
      {items.map(({ swap, pending, stuck }) => (
        <View key={swap.id} className="gap-2">
          <SectionTitle
            judul={
              swap.quotationDocNo
                ? `Tukar barang slip ${swap.quotationDocNo}`
                : "Tukar barang"
            }
            keterangan={
              swap.createdAt ? formatDateTime(swap.createdAt, swap.createdTz) : undefined
            }
          />
          <Card>
            {/*
              Keadaan antrean disebut apa adanya. Sales berdiri di depan pemilik toko yang
              barangnya sudah berpindah tangan; "belum terkirim" bukan kabar buruk, ia jawaban
              atas pertanyaan yang akan ditanyakan kantor.
            */}
            {stuck ? (
              <DataRow label="Status" nilai="Macet — buka tab Sinkron" />
            ) : pending ? (
              <DataRow label="Status" nilai="Menunggu terkirim" />
            ) : null}
            {swap.notes ? <DataRow label="Catatan" nilai={swap.notes} /> : null}
            <View className="gap-1 border-t border-border pt-2">
              {swap.items.map((baris) => (
                <View
                  key={`${baris.productId}-${baris.returnedCondition}`}
                  className="flex-row items-center justify-between gap-3"
                >
                  <Text size="sm" className="flex-1 text-foreground">
                    {baris.productName || namaProduk(baris.productId)}
                  </Text>
                  <Text size="xs" className="text-muted-foreground">
                    {LABEL_KONDISI[baris.returnedCondition]}
                  </Text>
                  <Text size="sm" className="font-semibold text-foreground">
                    {formatNumber(baris.qty)} pcs
                  </Text>
                </View>
              ))}
            </View>
            {swap.photoUrls.length > 0 ? <EvidencePhotos urls={swap.photoUrls} /> : null}
          </Card>
        </View>
      ))}
    </View>
  );
}
