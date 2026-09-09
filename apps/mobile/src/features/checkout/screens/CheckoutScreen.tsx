import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { FOC_REASONS } from "@anekasnack/constants";
import type { FocReason, FocTransaction } from "@anekasnack/types";
import type { PenyegaranLapangan } from "@/src/shared/lib/field-refresh";
import { cn } from "@/src/shared/lib/cn";
import { failureMessage } from "@/src/shared/lib/failure-message";
import { PRODUK_TANPA_NAMA } from "@/src/shared/lib/product-label";
import {
  isVisitLocked,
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
import { PhotoEvidence } from "@/src/shared/ui/PhotoEvidence";
import { ProductPicker } from "@/src/shared/ui/ProductPicker";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import {
  useActivity,
  useDraft,
  useFocOfActivity,
  useGiveableProducts,
  useRoadmapState,
} from "../hooks";
import { FieldMutationError, submitCheckout } from "../mutations";
import {
  EMPTY_CHECKOUT_DRAFT,
  FOC_REASON_LABEL,
  type CheckoutDraft,
  type FocDraftRow,
} from "../types";

/**
 * Langkah 6 — langkah TERAKHIR rantai kunjungan: menutup kunjungan, sekaligus mencatat barang
 * gratis bila ada (§10.A.1).
 *
 * <b>Ia satu layar, tanpa pasangan ringkasan</b> (keputusan pemilik proyek, 24 Agu 2026) —
 * berbeda dari balance, slip, dan pembayaran. Ringkasan ada supaya isian bisa DIPERIKSA
 * sebelum dikirim lalu dibuka lagi sesudahnya; di sini tak ada "sesudahnya": begitu terkirim
 * kunjungannya tertutup dan sales kembali ke hub. Pemeriksaan terakhirnya karena itu cukup
 * lewat dialog konfirmasi, yang menyebut isi FOC-nya apa adanya.
 *
 * <b>Bentuk yang paling LAZIM adalah yang tanpa FOC.</b> Kebanyakan kunjungan berakhir tanpa
 * satu pun barang gratis, jadi tombol utamanya berbunyi "Tutup kunjungan" apa adanya dan
 * bagian FOC berdiri sebagai isian OPSIONAL di bawahnya — bukan sebagai form yang harus
 * dilewati.
 *
 * <b>Tidak ada satu pun angka rupiah di layar ini</b> (keputusan pemilik proyek). Nilai FOC
 * ditetapkan SERVER dari harga dasar produk; angka yang dipajang klien tapi ditetapkan server
 * hanya bisa berselisih — dan yang berselisih di sini akan dibacakan ke pemilik toko.
 */
export function CheckoutScreen({
  outletId,
  activityId,
  penyegaran,
}: {
  /**
   * `null` = menutup penjualan WALK-IN (26 Agu 2026).
   *
   * Aturan FOC-nya identik — barang gratis di depan van tetap barang gratis. Yang berbeda
   * satu: penjualan yang tagihannya belum lunas TIDAK BISA ditutup, sebab tak ada outlet yang
   * bisa ditagih sisanya.
   */
  outletId: string | null;
  activityId: string;
  penyegaran: PenyegaranLapangan;
}) {
  const router = useRouter();
  const { data: activity } = useActivity(activityId);
  const { data: focList } = useFocOfActivity(activityId);
  const { items: catalog, vanEmpty } = useGiveableProducts();
  const roadmap = useRoadmapState(outletId, activityId);

  const [draft, setDraft] = useState<CheckoutDraft>(EMPTY_CHECKOUT_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  /*
   * Kunjungan yang sudah DITUTUP membuat layar ini baca-saja. Aturannya menyalin
   * `isVisitLocked` yang sama dengan empat layar langkah lain — kalau masing-masing
   * menghitungnya sendiri, ada layar yang memajang form untuk kunjungan yang sudah selesai,
   * dan kirimannya baru ditolak server jauh sesudah sales mengetiknya.
   */
  const history = activity != null && isVisitLocked(activity);

  const restore = useCallback((payload: unknown) => {
    if (typeof payload !== "object" || payload === null) return;
    const saved = payload as Partial<CheckoutDraft>;
    setDraft({
      items: Array.isArray(saved.items)
        ? saved.items.flatMap((row) =>
            typeof row === "object" && row !== null && typeof (row as FocDraftRow).productId === "string"
              ? [
                  {
                    productId: (row as FocDraftRow).productId,
                    qty: typeof (row as FocDraftRow).qty === "string" ? (row as FocDraftRow).qty : "",
                  },
                ]
              : [],
          )
        : [],
      reason: FOC_REASONS.includes(saved.reason as FocReason)
        ? (saved.reason as FocReason)
        : "OTHER",
      notes: typeof saved.notes === "string" ? saved.notes : "",
      photoUris: Array.isArray(saved.photoUris) ? saved.photoUris : [],
    });
  }, []);

  const { discard: discardDraft } = useDraft(activityId, "checkout", draft, restore, {
    enabled: !history,
  });

  const productName = useCallback(
    (productId: string) =>
      catalog.find((row) => row.product.id === productId)?.product.name ?? PRODUK_TANPA_NAMA,
    [catalog],
  );
  const availableOf = useCallback(
    (productId: string) => catalog.find((row) => row.product.id === productId)?.available ?? 0,
    [catalog],
  );

  /** Baris yang benar-benar akan dikirim — yang jumlahnya kosong atau nol tidak ikut. */
  const filledRows = useMemo(
    () =>
      draft.items.flatMap((row) => {
        const qty = Number.parseInt(row.qty, 10);
        return Number.isFinite(qty) && qty > 0 ? [{ productId: row.productId, qty }] : [];
      }),
    [draft.items],
  );

  const hasFoc = filledRows.length > 0;
  const totalPcs = filledRows.reduce((sum, row) => sum + row.qty, 0);
  /**
   * Penjualan WALK-IN yang tagihannya belum lunas TIDAK BISA ditutup (W8, 26 Agu 2026).
   *
   * Server menolaknya (`WALK_IN_NOT_SETTLED`) dan usecase menolaknya sebelum mengantre; yang
   * dilakukan layar adalah MENGATAKANNYA — tombol yang mati tanpa sebab adalah tombol yang
   * dicoba berkali-kali, dan sales tak akan menebak bahwa yang menahannya adalah uang.
   *
   * Kunjungan OUTLET tidak dijaga begini: tagihan toko memang boleh menunggak, dan itulah
   * gunanya piutang.
   */
  const belumLunas = !outletId && roadmap.hasOutstandingInvoice;
  const draftTouched =
    draft.items.length > 0 || draft.notes.trim().length > 0 || draft.photoUris.length > 0;

  const visitState: VisitState = useMemo(
    () =>
      history
        ? {
            isWalkIn: !outletId,
            hasOtherOpenQuotation: false,
            hasBalanceContent: roadmap.hasBalanceContent,
            hasQuotationContent: roadmap.hasQuotationContent,
            hasOutstandingInvoice: false,
            hasReceiptContent: roadmap.hasReceiptContent,
            hasSwappableQuotation: roadmap.hasSwappableQuotation,
            hasSwapContent: roadmap.hasSwapContent,
            hasCheckoutContent: true,
            isHistory: true,
          }
        : {
            isWalkIn: !outletId,
            hasOtherOpenQuotation: roadmap.hasOtherOpenQuotation,
            hasBalanceContent: roadmap.hasBalanceContent,
            hasQuotationContent: roadmap.hasQuotationContent,
            hasOutstandingInvoice: roadmap.hasOutstandingInvoice,
            hasReceiptContent: roadmap.hasReceiptContent,
            hasSwappableQuotation: roadmap.hasSwappableQuotation,
            hasSwapContent: roadmap.hasSwapContent,
            hasCheckoutContent: focList.length > 0,
          },
    [history, outletId, roadmap, focList.length],
  );

  const completedSteps: VisitStepId[] = history ? ["check-in", "checkout"] : ["check-in"];

  const bilah = (
    <BilahLangkah
      aktifId="checkout"
      keadaan={visitState}
      selesai={completedSteps}
      outletId={outletId}
      activityId={activityId}
    />
  );

  /** Kembali ke hub kunjungan — rantainya memang habis di sini. */
  const kembaliKeHub = useCallback(() => {
    router.dismissTo(ruteHub(outletId));
  }, [router, outletId]);

  function toggleProduct(productId: string, dipilih: boolean) {
    setError(null);
    setDraft((prev) =>
      dipilih
        ? prev.items.some((row) => row.productId === productId)
          ? prev
          : { ...prev, items: [...prev.items, { productId, qty: "1" }] }
        : { ...prev, items: prev.items.filter((row) => row.productId !== productId) },
    );
  }

  function setQty(productId: string, qty: string) {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((row) => (row.productId === productId ? { ...row, qty } : row)),
    }));
  }

  function submit() {
    setError(null);
    setSaving(true);
    try {
      submitCheckout({
        activityId,
        outletId,
        focItems: filledRows,
        focReason: draft.reason,
        focNotes: draft.notes.trim() || null,
        focPhotoUris: draft.photoUris,
      });
      /*
       * Draf dibuang HANYA setelah kirim berhasil. Membuangnya lebih dulu berarti isian yang
       * ditolak usecase — stok van kurang, foto belum diambil — hilang bersama penolakannya,
       * dan sales mengetik ulang dari ingatan.
       */
      discardDraft();
      setDraft(EMPTY_CHECKOUT_DRAFT);
      /*
       * Langsung kembali ke hub, TIDAK bertahan di layar ini seperti layar Pembayaran.
       * Bedanya bukan selera: kuitansi masih mungkin DICETAK sesudah terbit, jadi layarnya
       * harus tetap terbuka; checkout tak meninggalkan apa pun yang perlu dilakukan lagi, dan
       * layar yang bertahan sesudahnya hanya menahan sales di kunjungan yang sudah selesai.
       */
      kembaliKeHub();
    } catch (err) {
      setError(
        err instanceof FieldMutationError
          ? err.message
          : failureMessage(err, "Kunjungan gagal ditutup. Coba lagi."),
      );
    } finally {
      setSaving(false);
    }
  }

  /* ── Kunjungan yang sudah ditutup: dokumennya saja ─────────────────────────── */

  if (history) {
    return (
      <Screen
        lekat={bilah}
        aksi={<Button label="Selesai" iconLeft="check" onPress={kembaliKeHub} />}
      >
        <Card>
          <DataRow
            label="Kunjungan ditutup"
            nilai={
              activity?.completedAt
                ? formatDateTime(activity.completedAt, activity.createdTz)
                : "Waktu penutupan belum tersalin"
            }
            pemisah={false}
          />
        </Card>

        {focList.length === 0 ? (
          <EmptyState
            icon="gift"
            pesan="Kunjungan ini tidak memberikan barang gratis, atau catatannya belum tersalin ke perangkat. Buka tab Sinkron selagi ada jaringan."
          />
        ) : (
          <FocList items={focList} namaProduk={productName} />
        )}
      </Screen>
    );
  }

  /* ── Kunjungan berjalan: penutup + FOC opsional ────────────────────────────── */

  return (
    <Screen
      lekat={bilah}
      aksi={
        <>
          {/*
            Sebabnya berdiri TEPAT DI ATAS tombolnya, ikut lengket: keterangan yang tinggal di
            tengah layar tak pernah terbaca orang yang sedang menekan tombol di dasar.
          */}
          {belumLunas ? (
            <Text size="xs" className="text-danger-strong">
              Penjualan di van ini belum lunas. Terima dulu sisa pembayarannya lewat langkah
              Pembayaran — sesudah ditutup, tak ada lagi yang bisa ditagih.
            </Text>
          ) : null}
          <Button
            label={
              belumLunas
                ? "Belum bisa ditutup"
                : hasFoc
                  ? `Tutup ${outletId ? "kunjungan" : "penjualan"} & catat ${formatNumber(totalPcs)} pcs gratis`
                  : `Tutup ${outletId ? "kunjungan" : "penjualan"}`
            }
            iconLeft="check"
            disabled={belumLunas}
            loading={saving}
            loadingLabel="Menyimpan…"
            onPress={() => {
              setError(null);
              setConfirmClose(true);
            }}
          />
          {draftTouched ? (
            <Button
              label="Kosongkan isian"
              variant="ghost"
              iconLeft="trash-2"
              onPress={() => setConfirmClear(true)}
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
        icon="log-out"
        message="Menutup kunjungan tidak bisa dibatalkan dari lapangan. Pastikan balance, slip, dan pembayaran sudah dikerjakan sebelum melanjutkan."
      />

      {/*
        FOC yang sudah tercatat di kunjungan ini disebut lebih dulu — sales yang kembali ke
        layar ini setelah membatalkan sesuatu perlu tahu apa yang sudah terlanjur dicatat.
      */}
      {focList.length > 0 ? <FocList items={focList} namaProduk={productName} /> : null}

      <SectionTitle
        judul="Barang gratis (opsional)"
        keterangan="Contoh produk, promo, atau ganti rugi yang diserahkan saat pamit. Kosongkan bila tidak ada — kunjungan tetap bisa ditutup."
      />

      {vanEmpty ? (
        <Banner
          tone="warning"
          icon="package"
          message="Muatan van terbaca kosong di perangkat ini. Bila Anda memang membawa barang, segarkan dulu selagi ada jaringan."
        />
      ) : null}

      <ProductPicker
        products={catalog.map((row) => row.product)}
        multi
        terpilihIds={draft.items.map((row) => row.productId)}
        onUbah={(product, terpilih) => toggleProduct(product.id, terpilih)}
      />

      {draft.items.length > 0 ? (
        <Card>
          {draft.items.map((row, index) => (
            <View
              key={row.productId}
              className={cn("gap-1 py-2", index > 0 && "border-t border-border")}
            >
              <View className="flex-row items-center justify-between gap-2">
                <Text size="sm" className="flex-1 font-semibold text-foreground">
                  {productName(row.productId)}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Buang ${productName(row.productId)}`}
                  hitSlop={8}
                  onPress={() => toggleProduct(row.productId, false)}
                >
                  <Feather name="x" size={16} className="text-muted-foreground" />
                </Pressable>
              </View>
              <IsianJumlah
                label="Jumlah"
                nilai={row.qty}
                onUbah={(next) => setQty(row.productId, next)}
                min={0}
                /*
                 * Dibatasi sisa muatan van, bukan dibiarkan lalu ditolak usecase: sales yang
                 * mengetik angka melebihi isi vannya akan menemukan penolakannya setelah
                 * menekan tombol terakhir — sesudah memotret dan mengetik catatan.
                 */
                maks={availableOf(row.productId)}
                keterangan={`Sisa di van ${formatNumber(availableOf(row.productId))} pcs`}
              />
            </View>
          ))}
        </Card>
      ) : null}

      {/*
        Alasan & foto hanya muncul begitu ADA barang. Keduanya tak punya arti pada checkout
        tanpa FOC, dan isian yang selalu terpajang membuat bentuk yang paling lazim terlihat
        seperti form yang belum selesai diisi.
      */}
      {draft.items.length > 0 ? (
        <>
          <SectionTitle judul="Alasan pemberian" />
          <View className="flex-row flex-wrap gap-2">
            {FOC_REASONS.map((reason) => {
              const terpilih = draft.reason === reason;
              return (
                <Pressable
                  key={reason}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: terpilih }}
                  onPress={() => setDraft((prev) => ({ ...prev, reason }))}
                  style={{ minHeight: 44 }}
                  className={cn(
                    "justify-center rounded-xl border px-3.5 py-2",
                    terpilih ? "border-primary bg-primary-soft" : "border-border bg-card",
                  )}
                >
                  <Text size="sm" className="text-foreground">
                    {FOC_REASON_LABEL[reason]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Input
            label="Catatan (opsional)"
            placeholder="mis. dipajang di rak depan"
            value={draft.notes}
            onChangeText={(notes) => setDraft((prev) => ({ ...prev, notes }))}
          />

          <PhotoEvidence
            value={draft.photoUris}
            onChange={(photoUris) => setDraft((prev) => ({ ...prev, photoUris }))}
            title="Foto bukti barang gratis"
            required
            hint="Wajib minimal 1 foto begitu ada barang yang diserahkan — kantor memeriksanya lewat foto ini."
          />
        </>
      ) : null}

      <ConfirmDialog
        visible={confirmClose}
        judul="Tutup kunjungan?"
        pesan={
          hasFoc
            ? `Kunjungan ditutup dan ${formatNumber(filledRows.length)} produk (${formatNumber(totalPcs)} pcs) dicatat sebagai barang gratis. Sesudah ini kunjungan tidak bisa dibuka lagi dari lapangan.`
            : "Kunjungan ditutup tanpa barang gratis. Sesudah ini kunjungan tidak bisa dibuka lagi dari lapangan."
        }
        labelKonfirmasi="Tutup kunjungan"
        onKonfirmasi={() => {
          setConfirmClose(false);
          submit();
        }}
        onBatal={() => setConfirmClose(false)}
      />

      <ConfirmDialog
        visible={confirmClear}
        judul="Kosongkan isian?"
        pesan="Barang, alasan, dan catatan yang sudah diketik akan dibuang. Foto bukti ikut terhapus dari perangkat."
        labelKonfirmasi="Kosongkan"
        merusak
        onKonfirmasi={() => {
          setConfirmClear(false);
          setDraft(EMPTY_CHECKOUT_DRAFT);
          discardDraft();
        }}
        onBatal={() => setConfirmClear(false)}
      />
    </Screen>
  );
}

/**
 * Barang gratis yang sudah tercatat — dokumen, bukan isian.
 *
 * Nomor yang KOSONG dikatakan apa adanya. Sales yang membacakan nomor karangan ke pemilik
 * toko akan menyebut sesuatu yang tak pernah ada di kantor.
 *
 * <b>Tanpa satu pun angka rupiah</b> (keputusan pemilik proyek): nilai FOC ditetapkan server,
 * dan angka yang dipajang perangkat hanya bisa berselisih dengan yang tercatat kantor.
 */
function FocList({
  items,
  namaProduk,
}: {
  items: FocTransaction[];
  namaProduk: (productId: string) => string;
}) {
  return (
    <View className="gap-3">
      {items.map((foc) => (
        <View key={foc.id} className="gap-2">
          <SectionTitle
            judul={foc.docNo || "Barang gratis belum bernomor"}
            keterangan={foc.givenAt ? formatDateTime(foc.givenAt, foc.createdTz) : undefined}
          />
          <Card>
            <DataRow label="Alasan" nilai={FOC_REASON_LABEL[foc.reason]} />
            {foc.notes ? <DataRow label="Catatan" nilai={foc.notes} /> : null}
            <View className="gap-1 border-t border-border pt-2">
              {foc.items.map((line) => (
                <View
                  key={line.productId}
                  className="flex-row items-center justify-between gap-3"
                >
                  <Text size="sm" className="flex-1 text-foreground">
                    {line.productName || namaProduk(line.productId)}
                  </Text>
                  <Text size="sm" className="font-semibold text-foreground">
                    {formatNumber(line.qty)} pcs
                  </Text>
                </View>
              ))}
            </View>
            {foc.photos.length > 0 ? (
              <EvidencePhotos urls={foc.photos.map((photo) => photo.photoUrl)} />
            ) : null}
          </Card>
        </View>
      ))}
    </View>
  );
}
