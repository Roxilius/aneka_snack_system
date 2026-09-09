import { useCallback, useMemo, useState } from "react";
import { RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import { formatCurrency, formatDateTime, parseCurrency } from "@anekasnack/format";
import type { Receipt } from "@anekasnack/types";
import type { PenyegaranLapangan } from "@/src/shared/lib/field-refresh";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, DataRow, SectionTitle } from "@/src/shared/ui/Card";
import { ConfirmDialog } from "@/src/shared/ui/ConfirmDialog";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { PrintButton } from "@/src/shared/ui/PrintButton";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { BilahLangkah } from "@/src/shared/ui/BilahLangkah";
import { failureMessage } from "@/src/shared/lib/failure-message";
import {
  isVisitLocked,
  langkah,
  langkahBerikutnya,
  paramLangkah,
  ruteHub,
  type VisitState,
  type VisitStepId,
} from "@/src/shared/lib/visit-flow";
import { syncMetaDao } from "@/src/db/dao";
import { PaymentForm } from "../components/PaymentForm";
import {
  useActivity,
  useDraft,
  useHasOtherOpenQuotation,
  useOutstandingInvoices,
  useOutstandingWalkInInvoices,
  useReceiptsOfActivity,
  useVisitDocs,
} from "../hooks";
import { FieldMutationError, submitPayment } from "../mutations";
import { EMPTY_PAYMENT_DRAFT, type PaymentDraft } from "../types";

/**
 * Langkah 5 rantai kunjungan — menagih uang di outlet yang sedang dikunjungi (§8.5).
 *
 * <b>Ia layar KEDUA yang mencatat pembayaran, dan itu disengaja.</b> Pintu satunya berdiri di
 * luar kunjungan (`/trip/payments`), untuk sales yang menyapu piutang lama tanpa singgah
 * resmi. Keduanya memanggil usecase yang SAMA dan memakai isian yang SAMA; yang berbeda cuma
 * dari mana outletnya datang dan apakah ada `activityId` yang menempel — dua salinan aturan
 * uang akan menyimpang pada kasus yang paling jarang diuji.
 *
 * <b>Langkah ini bisa TIDAK ADA sama sekali</b> (keputusan pemilik proyek, 24 Agu 2026):
 * outlet tanpa tagihan beredar memang tak punya pekerjaan menagih, dan pilnya hilang dari
 * roadmap alih-alih dipajang mati. Layar ini tetap harus menjawab dengan jujur bila toh
 * dibuka langsung lewat URL setelah aplikasi dimatikan sistem.
 */
export function PaymentScreen({
  outletId,
  activityId,
  ringkas,
  penyegaran,
}: {
  /**
   * `null` = menagih penjualan WALK-IN (26 Agu 2026).
   *
   * Dua hal berubah: tagihannya dicari lewat rantai `activity → slip → tagihan` alih-alih
   * lewat outlet (tagihan walk-in ber-`outletId` null), dan pembayarannya WAJIB melunasi
   * sekaligus — pembeli perorangan tidak meninggalkan alamat untuk ditagih belakangan.
   */
  outletId: string | null;
  activityId: string;
  /** `true` = langkah RINGKASAN (`?ringkas=1` di URL), bukan state di dalam layar ini. */
  ringkas: boolean;
  penyegaran: PenyegaranLapangan;
}) {
  const router = useRouter();
  const walkIn = !outletId;
  const { data: activity } = useActivity(activityId);
  /*
   * Dua pembacaan, dan yang dipakai ditentukan ada-tidaknya outlet. Keduanya dipanggil tanpa
   * syarat — hook tak boleh berada di balik cabang — dan yang tak relevan dimatikan dengan
   * memberinya `null`, bukan dengan tidak memanggilnya.
   */
  const { data: invoicesOutlet } = useOutstandingInvoices(outletId);
  const { data: invoicesWalkIn } = useOutstandingWalkInInvoices(walkIn ? activityId : null);
  const invoices = walkIn ? invoicesWalkIn : invoicesOutlet;
  const { data: receipts } = useReceiptsOfActivity(activityId);
  const hasOtherOpenQuotation = useHasOtherOpenQuotation(outletId, activityId);
  const docs = useVisitDocs(activityId, outletId);

  const [draftTersimpan, setDraft] = useState<PaymentDraft>(EMPTY_PAYMENT_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  /*
   * Kunjungan yang sudah DITUTUP membuat layar ini baca-saja. Aturannya menyalin
   * `isVisitLocked` yang sama dengan tiga layar langkah lain — kalau masing-masing
   * menghitungnya sendiri, ada layar yang memajang form untuk kunjungan yang sudah selesai,
   * dan kirimannya baru ditolak server jauh sesudah sales mengetiknya.
   */
  const history = activity != null && isVisitLocked(activity);

  const restore = useCallback((payload: unknown) => {
    if (typeof payload !== "object" || payload === null) return;
    const saved = payload as Partial<PaymentDraft>;
    setDraft({
      selectedInvoiceIds: Array.isArray(saved.selectedInvoiceIds) ? saved.selectedInvoiceIds : [],
      cashAmount: typeof saved.cashAmount === "string" ? saved.cashAmount : "",
      transferAmount: typeof saved.transferAmount === "string" ? saved.transferAmount : "",
      transferRef: typeof saved.transferRef === "string" ? saved.transferRef : "",
      notes: typeof saved.notes === "string" ? saved.notes : "",
      photoUris: Array.isArray(saved.photoUris) ? saved.photoUris : [],
    });
  }, []);

  /**
   * Isian yang BERLAKU — pada walk-in, tagihannya dipilih SENDIRI (26 Agu 2026).
   *
   * <b>Diturunkan saat render, bukan disetel lewat efek.</b> Penjualan di van hanya punya satu
   * tagihan, dan mencentangnya adalah ketukan yang jawabannya sudah pasti; sedangkan efek yang
   * menuliskannya ke draf akan menyimpan pilihan yang bukan pilihan siapa pun, lalu bertahan
   * di SQLite sesudah tagihannya berubah. Draf tersimpan tetap memuat apa yang benar-benar
   * diketik sales — nominalnya saja.
   */
  const draft: PaymentDraft = useMemo(
    () =>
      walkIn
        ? { ...draftTersimpan, selectedInvoiceIds: invoices.map((invoice) => invoice.id) }
        : draftTersimpan,
    [walkIn, draftTersimpan, invoices],
  );

  const total = parseCurrency(draft.cashAmount) + parseCurrency(draft.transferAmount);

  /**
   * Sisa SELURUH tagihan yang dipilih — batas atas yang sah untuk pembayaran ini.
   *
   * Dihitung dari daftar tagihan yang dibaca layar, bukan dari yang diketik: kelebihan bayar
   * ditolak server dan tak punya tempat penampungan mana pun sejak saldo kredit outlet
   * dicabut, jadi menerimanya di sini berarti uang yang mengantre berhari-hari lalu gagal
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
  const overpaid = total > remaining;
  /**
   * Walk-in tidak boleh DICICIL (W8, 26 Agu 2026).
   *
   * Piutang melekat pada outlet, dan pembeli perorangan tidak meninggalkan alamat untuk
   * didatangi lagi — sisa yang tak terbayar di sini adalah uang yang tak akan pernah tertagih
   * oleh siapa pun. Server menolaknya (`WALK_IN_PAYMENT_MISMATCH`) dan usecase menolaknya
   * sebelum mengantre; yang dilakukan layar adalah MENGATAKANNYA lebih dulu, selagi sales
   * masih berdiri di depan pembelinya.
   */
  const kurangBayar = walkIn && draft.selectedInvoiceIds.length > 0 && total > 0 && total < remaining;

  /**
   * Sales sudah MENYENTUH isian ini — tagihan dipilih, ATAU nominal diketik.
   *
   * Sengaja "atau", bukan "dan" (25 Agu 2026). Sebelumnya tombolnya baru berganti dari
   * "Lewati" setelah KEDUANYA terisi, sehingga memilih tagihan lebih dulu — urutan yang
   * paling wajar — meninggalkan tombol yang masih berbunyi "Lewati, belum ada pembayaran"
   * di atas tagihan yang barusan dicentang. Tombol yang menyangkal apa yang baru saja
   * dilakukan sales membuatnya mengira centangnya tak tersimpan.
   */
  const draftTouched = draft.selectedInvoiceIds.length > 0 || total > 0;
  /** Ada isian yang bisa DIKIRIM — itu yang memunculkan langkah Ringkasan pembayaran. */
  const draftReady =
    draft.selectedInvoiceIds.length > 0 && total > 0 && !overpaid && !kurangBayar;

  /**
   * Kenapa isian yang sudah disentuh belum bisa diperiksa; `null` bila memang sudah bisa.
   *
   * DIKATAKAN, bukan cuma dimatikan: tombol mati tanpa sebab adalah tombol yang dicoba
   * berkali-kali. Ia juga yang membedakan tiga sebab yang tampak sama dari luar.
   */
  const blocker = !draftTouched || draftReady
    ? null
    : draft.selectedInvoiceIds.length === 0
      ? "Pilih dulu tagihan yang dibayar."
      : total <= 0
        ? "Isi dulu nominal yang diterima."
        : kurangBayar
          ? `Penjualan di van wajib dibayar lunas sekaligus — ${formatCurrency(remaining)}. Sisanya tidak bisa ditagih belakangan.`
          : `Jumlah pembayaran melebihi sisa tagihan yang dipilih (${formatCurrency(remaining)}).`;

  // Yang DISIMPAN adalah draf tersimpan, bukan yang sudah dilengkapi pilihan otomatis: draf
  // harus memuat apa yang benar-benar diketik sales, bukan turunan yang bisa berubah sendiri.
  const { discard: discardDraft } = useDraft(activityId, "payment", draftTersimpan, restore, {
    /*
     * Penunjuk langkah berhenti ditulis begitu kunjungan ini sudah punya kuitansi: ia
     * menjawab "sales berhenti di mana", dan langkah yang sudah menghasilkan dokumen bukan
     * lagi tempat berhenti — "lanjutkan kunjungan" akan selamanya mendarat di sini.
     */
    recordStep: receipts.length === 0,
    enabled: !history,
  });

  const visitState: VisitState = useMemo(
    () =>
      history
        ? {
            isWalkIn: walkIn,
            hasOtherOpenQuotation: false,
            hasBalanceContent: docs.balance != null,
            hasQuotationContent: docs.slipDibuat != null,
            hasOutstandingInvoice: false,
            hasReceiptContent: docs.payments.length > 0,
            hasSwappableQuotation: docs.adaSlipUntukSwap,
            hasSwapContent: docs.swaps.length > 0,
            /* Jejak checkout — alasannya di `CheckInScreen`. */
            hasCheckoutContent:
              activity?.status === "COMPLETED" && activity.serviceType === "NORMAL",
            isHistory: true,
          }
        : {
            isWalkIn: walkIn,
            hasOtherOpenQuotation: hasOtherOpenQuotation,
            /*
             * Balance kunjungan INI, bukan `false` (25 Agu 2026). Mengirim hitungan menandai
             * slipnya `is_returned`, sehingga slip itu berhenti muncul sebagai slip terbuka —
             * dan pil Balance stock lenyap dari roadmap tepat pada gerakan yang baru saja
             * dilakukan sales, bersama satu-satunya jalan menuju hitungan yang barusan
             * dikirimnya.
             */
            hasBalanceContent: docs.balance != null,
            hasQuotationContent: docs.slipDibuat != null,
            hasOutstandingInvoice: invoices.length > 0,
            /*
             * Draf yang terisi sudah cukup memunculkan langkah ringkasan — persis pola layar
             * Stock in slip. Tanpa itu, tombol "Periksa sebelum kirim" mengantar ke pil yang
             * tidak berdiri di roadmap mana pun.
             */
            hasReceiptContent: receipts.length > 0 || draftReady,
            hasSwappableQuotation: docs.adaSlipUntukSwap,
            hasSwapContent: docs.swaps.length > 0,
          },
    [
      history,
      walkIn,
      docs,
      hasOtherOpenQuotation,
      invoices.length,
      receipts.length,
      draftReady,
      activity,
    ],
  );

  const completedSteps: VisitStepId[] = receipts.length
    ? ["check-in", "payment", "payment-summary"]
    : ["check-in"];

  const roadmap = (
    <BilahLangkah
      aktifId={ringkas ? "payment-summary" : "payment"}
      keadaan={visitState}
      selesai={completedSteps}
      outletId={outletId}
      activityId={activityId}
    />
  );

  /** Buka satu langkah lain; `back` menentukan OPERASI, bukan sekadar animasi. */
  const openStep = (id: VisitStepId, back = false) => {
    const target = langkah(id);
    if (!target?.route) return;
    const route = { pathname: target.route, params: paramLangkah(target, outletId, activityId) };
    if (back) router.dismissTo(route);
    else router.push(route);
  };

  /**
   * Pindah ke langkah berikutnya, atau kembali ke layar kunjungan bila rantainya habis.
   *
   * Saat rantai habis, penunjuk langkah disetel ke `checkout` — langkah terakhir yang layarnya
   * belum ada. Tanpa penanda itu, layar kunjungan membaca penunjuk lama lalu melempar sales
   * kembali ke sini, dan keduanya saling melempar tanpa henti.
   */
  const continueFrom = useCallback(
    (current: VisitStepId) => {
      const next = langkahBerikutnya(current, visitState);
      if (next?.route) {
        router.push({
          pathname: next.route,
          params: paramLangkah(next, outletId, activityId),
        });
        return;
      }
      if (!history) syncMetaDao.setVisitStep(activityId, "checkout");
      router.dismissTo(ruteHub(outletId));
    },
    [router, outletId, activityId, visitState, history],
  );

  const currentStep: VisitStepId = ringkas ? "payment-summary" : "payment";

  const documentAction = useMemo(() => {
    const next = langkahBerikutnya(currentStep, visitState);
    return (
      <Button
        label={next ? "Lanjut" : "Selesai"}
        icon={next ? "arrow-right" : undefined}
        onPress={() => continueFrom(currentStep)}
      />
    );
  }, [currentStep, visitState, continueFrom]);

  function submit() {
    setError(null);
    setSaving(true);
    try {
      submitPayment({
        activityId,
        outletId,
        selectedInvoiceIds: draft.selectedInvoiceIds,
        cashAmount: parseCurrency(draft.cashAmount),
        transferAmount: parseCurrency(draft.transferAmount),
        transferRef: draft.transferRef.trim() || null,
        notes: draft.notes.trim() || null,
        evidenceUris: draft.photoUris,
      });
      /*
       * Draf dibuang HANYA setelah kirim berhasil. Membuangnya lebih dulu berarti isian yang
       * ditolak usecase — nominal melebihi sisa, foto belum diambil — hilang bersama
       * penolakannya, dan sales mengetik ulang dari ingatan.
       */
      discardDraft();
      setDraft(EMPTY_PAYMENT_DRAFT);
      /*
       * TIDAK melompat ke langkah berikutnya. Layar bertahan di ringkasan yang kini memajang
       * kuitansinya, sebab cetak dokumen baru mungkin SESUDAH kuitansinya terbit — dan sales
       * yang sudah dilempar maju harus mencari jalan kembali untuk mencetak kertas yang
       * justru ditunggu pemilik toko di depannya.
       */
      setDone(true);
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

  /* ── Kunjungan yang sudah ditutup: dokumennya saja ─────────────────────────── */

  if (history) {
    return (
      <Screen lekat={roadmap} aksi={documentAction}>
        {docs.payments.length === 0 ? (
          <EmptyState
            icon="credit-card"
            pesan="Kunjungan ini tidak mencatat pembayaran, atau kuitansinya belum tersalin ke perangkat. Buka tab Sinkron selagi ada jaringan."
          />
        ) : (
          <ReceiptList receipts={docs.payments.map((row) => row.receipt)} />
        )}
      </Screen>
    );
  }

  /* ── Langkah RINGKASAN ─────────────────────────────────────────────────────── */

  if (ringkas) {
    /*
     * Draf yang SIAP dikirim didahulukan atas kuitansi yang sudah ada, dan urutan itu bukan
     * selera: outlet boleh membayar dua kali dalam satu kunjungan (tunai dulu, transfer
     * menyusul setelah menelepon kantornya). Kalau dokumen yang didahulukan, isian kedua
     * tidak punya satu pun layar untuk diperiksa sebelum dikirim.
     */
    if (draftReady) {
      return (
        <Screen
          lekat={roadmap}
          aksi={
            <>
              <Button
                label="Catat pembayaran"
                iconLeft="check"
                loading={saving}
                loadingLabel="Menyimpan…"
                onPress={submit}
              />
              <Button
                label="Kembali ke isian"
                variant="ghost"
                iconLeft="arrow-left"
                onPress={() => openStep("payment", true)}
              />
            </>
          }
        >
          <SectionTitle
            judul="Periksa sebelum dikirim"
            keterangan="Angka ini yang akan tercatat sebagai uang masuk hari ini."
          />
          {error ? <Banner tone="danger" message={error} /> : null}
          <PaymentForm
            invoices={invoices}
            value={draft}
            onChange={setDraft}
            walkIn={walkIn}
            disabled
          />
        </Screen>
      );
    }

    return (
      <Screen lekat={roadmap} aksi={documentAction}>
        {receipts.length === 0 ? (
          <EmptyState
            icon="credit-card"
            pesan="Belum ada pembayaran yang dicatat di kunjungan ini."
            aksi={
              <Button
                label="Catat pembayaran"
                iconLeft="plus"
                onPress={() => openStep("payment", true)}
              />
            }
          />
        ) : (
          <>
            {done ? (
              <Banner
                tone="success"
                icon="check-circle"
                message="Pembayaran tercatat di perangkat. Nomor kuitansinya terbit begitu catatan ini terkirim ke kantor."
              />
            ) : null}
            <ReceiptList receipts={receipts} />
            {/*
              Menawarkan pembayaran KEDUA hanya bila masih ada yang bisa ditagih. Tombol yang
              mengantar ke daftar tagihan kosong adalah tombol yang mengantar ke jalan buntu.
            */}
            {invoices.length > 0 ? (
              <Button
                label="Catat pembayaran lagi"
                variant="ghost"
                iconLeft="plus"
                onPress={() => openStep("payment", true)}
              />
            ) : null}
          </>
        )}
      </Screen>
    );
  }

  /* ── Langkah ISIAN ─────────────────────────────────────────────────────────── */

  return (
    <Screen
      lekat={roadmap}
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
            label={draftTouched ? "Periksa sebelum kirim" : "Lewati, belum ada pembayaran"}
            icon="arrow-right"
            /*
             * Dimatikan hanya bila isiannya SUDAH disentuh tapi belum sah — bukan pada isian
             * yang masih kosong, yang memang boleh dilewati. Sebabnya dikatakan di atas.
             */
            disabled={blocker != null}
            onPress={() => {
              setError(null);
              if (!draftTouched) {
                discardDraft();
                /*
                 * Dari langkah ISIAN, bukan dari ringkasannya: tak ada satu pun tagihan yang
                 * dipilih, jadi langkah Ringkasan pembayaran memang tidak berdiri di roadmap.
                 */
                continueFrom("payment");
                return;
              }
              openStep("payment-summary");
            }}
          />

          {draft.selectedInvoiceIds.length > 0 || total > 0 || draft.notes.trim() ? (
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

      {receipts.length > 0 ? (
        <Banner
          tone="info"
          icon="check-circle"
          message={`Kunjungan ini sudah mencatat ${receipts.length} pembayaran. Yang berikut ini akan menjadi kuitansi tersendiri.`}
        />
      ) : null}

      <PaymentForm invoices={invoices} value={draft} onChange={setDraft} walkIn={walkIn} />

      <ConfirmDialog
        visible={confirmClear}
        judul="Kosongkan isian?"
        pesan="Tagihan yang dipilih, nominal, dan catatan yang sudah diketik akan dibuang. Foto bukti ikut terhapus dari perangkat."
        labelKonfirmasi="Kosongkan"
        merusak
        onKonfirmasi={() => {
          setConfirmClear(false);
          setDraft(EMPTY_PAYMENT_DRAFT);
          discardDraft();
        }}
        onBatal={() => setConfirmClear(false)}
      />
    </Screen>
  );
}

/**
 * Kuitansi yang sudah tercatat — dokumen, bukan isian.
 *
 * Nomor yang KOSONG dikatakan apa adanya. Sales yang membacakan nomor karangan ke pemilik
 * toko akan menyebut sesuatu yang tak pernah ada di kantor.
 */
function ReceiptList({ receipts }: { receipts: Receipt[] }) {
  return (
    <View className="gap-3">
      {receipts.map((receipt) => (
        <View key={receipt.id} className="gap-2">
          <SectionTitle
            judul={receipt.docNo || "Kuitansi belum bernomor"}
            keterangan={
              receipt.receivedAt
                ? formatDateTime(receipt.receivedAt, receipt.createdTz)
                : undefined
            }
            aksi={<PrintButton dokumen="kuitansi" />}
          />
          <Card>
            <DataRow label="Tunai" nilai={formatCurrency(receipt.cashAmount)} />
            <DataRow label="Transfer" nilai={formatCurrency(receipt.transferAmount)} />
            {receipt.transferRef ? (
              <DataRow label="Referensi transfer" nilai={receipt.transferRef} />
            ) : null}
            <DataRow label="Total diterima" nilai={formatCurrency(receipt.totalAmount)} />
            {receipt.notes ? <DataRow label="Catatan" nilai={receipt.notes} /> : null}

            {receipt.allocations.length > 0 ? (
              <View className="gap-1 border-t border-border pt-2">
                <Text size="xs" className="text-hint">
                  Menutup tagihan
                </Text>
                {receipt.allocations.map((line) => (
                  <View
                    key={line.invoiceId}
                    className="flex-row items-center justify-between gap-3"
                  >
                    <Text size="sm" className="flex-1 text-foreground">
                      {line.invoiceDocNo || "Tagihan belum bernomor"}
                    </Text>
                    <Text size="sm" className="font-semibold text-foreground">
                      {formatCurrency(line.allocatedAmount)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </Card>
        </View>
      ))}
    </View>
  );
}
