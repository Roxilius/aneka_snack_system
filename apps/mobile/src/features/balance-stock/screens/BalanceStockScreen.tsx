import { useCallback, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { formatCurrency, formatNumber } from "@anekasnack/format";
import type { Quotation, UUID } from "@anekasnack/types";
import { failureMessage } from "@/src/shared/lib/failure-message";
import { PRODUK_TANPA_NAMA } from "@/src/shared/lib/product-label";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, DataRow, SectionTitle } from "@/src/shared/ui/Card";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { EvidencePhotos } from "@/src/shared/ui/EvidencePhotos";
import { Input } from "@/src/shared/ui/Input";
import { PhotoEvidence } from "@/src/shared/ui/PhotoEvidence";
import { Screen } from "@/src/shared/ui/Screen";
import { ProductThumb } from "@/src/shared/ui/ProductThumb";
import { Text } from "@/src/shared/ui/Text";
import {
  useActivity,
  useHasOutstandingInvoice,
  useDraft,
  useOpenQuotation,
  useProductNames,
  useSubmittedBalance,
  useVanStock,
  useVisitDocs,
  type BalanceTerkirim,
} from "../hooks";
import { NILAI_AWAL, type RowValue } from "../types";
import { CountSheet } from "../components/CountSheet";
import { FieldMutationError, submitBalance } from "../mutations";
import { router } from "expo-router";
import { syncMetaDao } from "@/src/db/dao";
import {
  isVisitLocked,
  langkah,
  langkahBerikutnya,
  langkahKunjungan,
  paramLangkah,
  type VisitState,
  type VisitStepId,
} from "@/src/shared/lib/visit-flow";
import { ConfirmDialog } from "@/src/shared/ui/ConfirmDialog";
import { BilahLangkah } from "@/src/shared/ui/BilahLangkah";
import { PrintButton } from "@/src/shared/ui/PrintButton";

/**
 * BALANCE STOCK — menghitung ulang rak, lalu menutup slipnya.
 *
 * Enam aturan yang membentuk layar ini, dan empat di antaranya ada karena angka di sini
 * berujung pada TAGIHAN orang lain:
 *
 * 1. **"Belum dihitung" adalah keadaan NYATA, dan Lanjut ditahan sampai semuanya dihitung.**
 *    Yang tak dihitung dianggap LAKU oleh server, jadi satu produk terlewat menagih outlet
 *    penuh untuk barang yang masih di raknya — kesalahan yang bernilai uang dan tak terlihat
 *    sampai outlet protes. Aturan ini sempat dicabut menjadi baku nol lalu DIKEMBALIKAN
 *    (22 Agu 2026) bersama rancangan sheet: dulu menegaskan satu produk berarti tiga isian
 *    terpencar di antara kartu, sekarang cukup dua ketukan pada satu sheet. Beban yang jadi
 *    alasan pencabutan sudah tidak ada, sedangkan bahayanya tetap.
 * 2. **Yang laku dihitung dan DIPAJANG sebelum dikirim.** Sales menandatangani angka yang
 *    dilihatnya, bukan angka yang muncul setelahnya.
 * 3. **Retur tidak boleh melebihi isi slip**, dan layar MENGATAKAN jalan keluarnya (menu
 *    Swap) alih-alih sekadar menolak angkanya. Kelebihan itu barang yang sudah tertagih;
 *    memperlakukannya sebagai retur akan mengurangi tagihan atas uang yang sudah masuk.
 * 4. **Tiga kondisi dipisah** (bagus / mendekati kedaluwarsa / rusak) karena ketiganya
 *    pulang ke van sebagai barang yang berbeda — yang rusak tak bisa dijual lagi.
 * 5. **Tidak ada yang perlu dihitung adalah JAWABAN**, bukan layar kosong: outlet tanpa slip
 *    terbuka memang tidak menyisakan apa pun.
 * 6. **Ringkasan adalah LANGKAH KEDUA, bukan dialog** (22 Agu 2026, keputusan pemilik
 *    proyek). Aturan 2 sebelumnya dijalankan lewat satu baris "Laku" di bawah tiap kartu —
 *    terpencar di antara isian, dan pada slip berisi delapan produk tak pernah terlihat
 *    sekaligus. Langkah kedua memajang seluruh hitungan pada satu layar, tempat angka yang
 *    ganjil menonjol dengan sendirinya. Kembali dari ringkasan mengembalikan form beserta
 *    hitungannya — lihat `../steps`.
 */


export function BalanceStockScreen({
  outletId,
  activityId,
  ringkas,
}: {
  outletId: string;
  activityId: string;
  /** `true` = langkah RINGKASAN (`?ringkas=1`), langkah roadmap tersendiri. */
  ringkas: boolean;
}) {
  const { data: quotation } = useOpenQuotation(outletId);
  const products = useProductNames();
  /*
   * Hitungan yang SUDAH dikirim dibaca dari entri antreannya — balance stock tak punya tabel
   * dokumen di perangkat. Tanpa ini, mengetuk pil "Balance stock" sesudah hitungannya
   * terkirim mendarat di layar kosong: slipnya memang sudah ditandai diretur, jadi tak ada
   * lagi pekerjaan — tetapi yang dicari pemencet pil itu justru angka yang barusan dikirim.
   */
  const terkirim = useSubmittedBalance(activityId);

  /*
   * Kunjungan yang sudah DITUTUP membuat layar ini baca-saja. Tanpa penjaga ini, membuka
   * kembali kunjungan kemarin memakai slip terbuka outlet HARI INI sebagai bahan form: sales
   * disodori isian hitungan rak untuk kunjungan yang sudah tak menerima dokumen apa pun lagi,
   * dan kiriman itu baru ditolak server jauh sesudah rak toko benar-benar dihitung ulang.
   */
  const { data: kunjungan } = useActivity(activityId);
  const riwayat = kunjungan != null && isVisitLocked(kunjungan);

  /*
   * Keadaan roadmap dibaca dari DOKUMEN kunjungan itu, bukan dari apa yang kebetulan sudah
   * dipegang layar ini. `terkirim` dan `quotation` menjawab pertanyaan yang mirip tetapi tidak
   * sama — yang kedua hanya memuat slip yang masih TERBUKA — sehingga menyimpulkan roadmap
   * darinya membuat pil "Stock in slip" hilang pada kunjungan yang slipnya sudah di-balance.
   * Perakit yang sama dipakai ketiga layar langkah, dan itu yang membuat ketiganya mustahil
   * memajang roadmap yang berbeda untuk kunjungan yang sama.
   */
  const dokumen = useVisitDocs(activityId, outletId);
  /*
   * Tagihan beredar dibaca DI SINI walau layar ini tak menagih apa pun (25 Agu 2026): tanpa
   * itu langkah Pembayaran hilang dari roadmap DAN dilewati `langkahBerikutnya`, tepat pada
   * balance yang baru saja menerbitkan tagihannya sendiri. Alasan lengkapnya di
   * `useHasOutstandingInvoice`.
   */
  const adaTagihanBeredar = useHasOutstandingInvoice(outletId);
  const keadaanDokumen: VisitState = {
    /*
     * `hasOtherOpenQuotation` tetap benar di luar mode riwayat: layar ini hanya bisa dicapai
     * bila memang ada slip dari kunjungan LAIN yang perlu dihitung.
     */
    hasOtherOpenQuotation: !riwayat,
    hasBalanceContent: dokumen.balance != null,
    hasQuotationContent: dokumen.slipDibuat != null,
    hasOutstandingInvoice: !riwayat && adaTagihanBeredar,
    hasReceiptContent: dokumen.payments.length > 0,
    hasSwappableQuotation: dokumen.adaSlipUntukSwap,
    hasSwapContent: dokumen.swaps.length > 0,
    /* Jejak checkout — alasannya di `CheckInScreen`. */
    hasCheckoutContent: kunjungan?.status === "COMPLETED" && kunjungan.serviceType === "NORMAL",
    isHistory: riwayat,
  };
  /*
   * Di mode riwayat SELURUH pil yang tersisa sudah selesai — penyaringnya memang "punya
   * dokumen", dan dokumen yang ada berarti langkahnya sudah dikerjakan. Dihitung dari daftar
   * yang sudah tersaring, bukan didaftar sendiri: dua daftar untuk satu jawaban akan
   * menyimpang persis ketika satu langkah disisipkan.
   */
  const selesaiDokumen = riwayat
    ? langkahKunjungan(keadaanDokumen).map((step) => step.id)
    : SELESAI_SAMPAI_BALANCE;

  /** Langkah yang layarnya sedang terbuka — satu-satunya pembeda kedua cabang di bawah. */
  const langkahSekarang: VisitStepId = ringkas ? "balance-summary" : "balance-stock";

  /**
   * Tombol lengket layar DOKUMEN — dipakai langkah isian maupun ringkasan.
   *
   * Langkah sekarang mengikuti `?ringkas=`, bukan ditetapkan mati: pil Ringkasan balance tetap
   * ada, jadi "Lanjut" dari langkah isian harus mendarat di sana lebih dulu. Melompatinya
   * membuat pil itu hanya bisa dicapai dengan menekannya sendiri, dan urutan yang dijanjikan
   * bilah roadmap berhenti dipatuhi tombolnya.
   */
  const aksiDokumen = (
    <AksiLangkah
      outletId={outletId}
      activityId={activityId}
      sekarang={langkahSekarang}
      keadaan={keadaanDokumen}
      catatLangkah={!riwayat}
    />
  );

  /*
   * <b>DUA langkah, dua tampilan</b> — dan yang menentukan adalah ADA-TIDAKNYA hitungan yang
   * sudah dikirim, bukan sudah-tidaknya kunjungan ditutup.
   *
   * Perbedaan itu penting dan sempat salah (23 Agu 2026). Aplikasi belum bisa menutup
   * kunjungan sama sekali — checkout belum dibangun — sehingga kunjungan yang punya hitungan
   * praktis SELALU masih `STARTED`. Mengikat baca-saja pada "kunjungan sudah ditutup" membuat
   * kedua pil jatuh ke tampilan yang sama.
   *
   * Ikatan yang benar adalah entrinya: begitu balance mengantre, slipnya ditandai diretur dan
   * barangnya kembali ke van. Sejak detik itu isian tak boleh hidup lagi — kiriman kedua
   * meretur barang yang sama dua kali.
   *
   * Yang membedakan kedua layar: `BalanceTerkunci` memajang apa yang DIHITUNG sales, produk
   * demi produk; `BalanceTerkirimView` memajang rekap beserta nilai yang tertagih, dan di
   * sanalah ikon cetak berdiri.
   */
  if (terkirim) {
    return ringkas ? (
      <BalanceTerkirimView
        data={terkirim}
        outletId={outletId}
        activityId={activityId}
        aktifId="balance-summary"
        keadaan={keadaanDokumen}
        selesai={selesaiDokumen}
        aksi={aksiDokumen}
        productName={(id) => products.get(id)?.name ?? PRODUK_TANPA_NAMA}
      />
    ) : (
      <BalanceTerkunci
        data={terkirim}
        roadmap={
          <BilahLangkah
            aktifId="balance-stock"
            keadaan={keadaanDokumen}
            selesai={selesaiDokumen}
            outletId={outletId}
            activityId={activityId}
          />
        }
        aksi={aksiDokumen}
        productName={(id) => products.get(id)?.name ?? PRODUK_TANPA_NAMA}
      />
    );
  }

  /*
   * Kunjungan yang sudah ditutup TANPA hitungan berhenti di sini — cabang di bawah berujung
   * pada isian, dan kunjungan tertutup tak boleh menerima dokumen apa pun lagi.
   *
   * Seharusnya mustahil (pil "Balance stock" memang tak muncul pada kunjungan yang tak
   * menghitung apa pun), tetapi rutenya tetap bisa dituju langsung setelah aplikasi dimatikan
   * sistem. Layar MENGAKU tidak tahu alih-alih membuka form.
   */
  if (riwayat) {
    return (
      <Screen
        lekat={
          <BilahLangkah
            aktifId="balance-stock"
            keadaan={keadaanDokumen}
            selesai={selesaiDokumen}
            outletId={outletId}
            activityId={activityId}
          />
        }
        aksi={aksiDokumen}
      >
        <EmptyState
          icon="clipboard"
          pesan="Kunjungan ini tidak menghitung sisa titipan, atau hitungannya belum tersalin ke perangkat. Buka tab Sinkron selagi ada jaringan."
        />
      </Screen>
    );
  }

  /*
   * Slip yang lahir di KUNJUNGAN INI bukan pekerjaan hari ini.
   *
   * Sales baru saja menyerahkan barangnya beberapa menit lalu; menghitung sisanya sekarang
   * berarti mengembalikan barang yang belum sempat dijual toko, dan dokumen balance-nya
   * membatalkan penyerahan yang baru saja terjadi. Sisa titipan itu dihitung pada kunjungan
   * BERIKUTNYA — aturan yang sama sudah dikatakan layar Stock in slip dari sisi seberangnya,
   * dan tanpa pasangannya di sini rantai layar mengantar sales tepat ke perbuatan itu.
   *
   * Diperlakukan sebagai "tidak ada yang perlu dihitung", bukan sebagai penolakan: bagi
   * kunjungan ini memang benar-benar tak ada pekerjaannya.
   */
  if (!quotation || quotation.activityId === activityId) {
    return (
      <Screen
        /*
          Bilah langkah dipajang JUGA di keadaan kosong — tanpanya layar ini adalah jalan
          buntu: tak ada isian, tak ada tombol, dan penunjuk langkah yang mengantar sales ke
          sini akan mengantarnya lagi setiap kali kunjungan dibuka.
        */
        lekat={
          <BilahLangkah
            aktifId="balance-stock"
            keadaan={{ hasOtherOpenQuotation: false, hasBalanceContent: false, hasQuotationContent: false }}
            selesai={["check-in"]}
            outletId={outletId}
            activityId={activityId}
          />
        }
      >
        <EmptyState
          icon="check-circle"
          pesan={
            quotation
              ? "Titipan yang barusan diserahkan dihitung pada kunjungan BERIKUTNYA, bukan sekarang. Belum ada yang perlu dihitung di kunjungan ini."
              : "Tidak ada titipan yang perlu dihitung di outlet ini. Slip baru bisa langsung dibuat lewat menu Stock in slip."
          }
        />
      </Screen>
    );
  }

  return (
    <BalanceForm
      quotation={quotation}
      activityId={activityId}
      outletId={outletId}
      ringkas={ringkas}
      productName={(id) => products.get(id)?.name ?? PRODUK_TANPA_NAMA}
    />
  );
}

/*
 * Di luar komponen supaya tidak lahir ulang tiap render — larik baru pada tiap render membuat
 * `BilahLangkah` menghitung ulang seluruh pilnya tanpa satu pun yang berubah.
 */
const SELESAI_SAMPAI_BALANCE: readonly VisitStepId[] = [
  "check-in",
  "balance-stock",
  "balance-summary",
];

/**
 * Lanjut ke langkah berikutnya sesudah balance terkirim.
 *
 * Modul-level, bukan di dalam `BalanceForm`: sejak layar ringkasan MENAHAN sales sesudah kirim
 * (23 Agu 2026), yang memanggilnya adalah tombol di `BalanceTerkirimView` — komponen lain,
 * jawaban yang sama. Menyalinnya ke sana berarti dua definisi untuk satu perpindahan, dan yang
 * menyimpang diam-diam adalah penunjuk `checkout` di bawah.
 *
 * `adaSlipTerbuka: false` — balance inilah yang baru saja menutupnya, jadi menanyakannya ke
 * cache pada detik ini akan membaca keadaan yang sedang berubah.
 *
 * Saat rantai habis, penunjuk langkah disetel ke `checkout` — langkah terakhir yang layarnya
 * belum ada. Tanpa penanda itu, hub membaca penunjuk lama lalu melempar sales kembali ke sini,
 * dan keduanya saling melempar tanpa henti.
 */
function lanjutSetelahBalance(
  outletId: string,
  activityId: string,
  /** Balance ini menerbitkan tagihan (slip konsinyasi) — penentu munculnya langkah Pembayaran. */
  adaTagihanBeredar: boolean,
) {
  /*
   * `hasBalanceContent: true` WAJIB, dan ketiadaannya adalah bug (25 Agu 2026): tanpa itu
   * `balance-summary` tidak berdiri di daftar yang sudah tersaring, `findIndex` menjawab -1,
   * dan `langkahBerikutnya` mengembalikan null — sales dibuang ke hub tepat sesudah mengirim
   * hitungan, alih-alih dibawa ke langkah berikutnya (Swap sejak 30 Agu 2026).
   */
  const berikutnya = langkahBerikutnya("balance-summary", {
    hasOtherOpenQuotation: false,
    hasBalanceContent: true,
    hasQuotationContent: false,
    hasOutstandingInvoice: adaTagihanBeredar,
    /*
     * `true`, bukan dibaca dari cache — sebab yang barusan dihitung ITULAH slipnya. Balance
     * hanya berlaku bila outlet punya slip, dan slip yang sudah ditutup justru bentuk yang
     * paling lazim untuk ditukar. Menanyakannya ke cache pada detik ini akan membaca keadaan
     * yang sedang berubah, alasan yang sama dengan `hasOtherOpenQuotation: false` di atas.
     */
    hasSwappableQuotation: true,
  });
  if (berikutnya?.route) {
    router.push({
      pathname: berikutnya.route,
      params: paramLangkah(berikutnya, outletId, activityId),
    });
    return;
  }
  syncMetaDao.setVisitStep(activityId, "checkout");
  /*
   * `dismissTo`, bukan `replace`: hub sudah ada di dasar tumpukan, dan mengupas kembali ke
   * sana membuang seluruh langkah di atasnya sekaligus bergerak kiri→kanan — arah yang benar
   * untuk "kembali ke ringkasan kunjungan".
   */
  router.dismissTo({ pathname: "/trip/activity/[outletId]", params: { outletId } });
}

/**
 * Langkah ISIAN sebuah kunjungan yang sudah ditutup — bentuk daftar produk, tanpa kendali.
 *
 * <b>Kenapa bukan langsung memajang ringkasannya.</b> Isian dan ringkasan adalah dua langkah
 * berbeda, dan tetap berbeda sesudah kunjungannya ditutup: yang ini menjawab "apa yang saya
 * hitung di rak", produk demi produk dalam bentuk yang sama dengan saat sales menghitungnya;
 * yang satunya memajang rekap beserta nilai yang tertagih. Sales yang membuka kembali
 * kunjungan kemarin untuk memeriksa satu produk mencarinya di daftar, bukan di rekap.
 *
 * Kartunya sengaja menyalin bentuk kartu di layar isian — kotak "Barang yang kembali" yang
 * sama, di tempat yang sama — dikurangi tombol "Ubah"/"Hitung stok". Yang berubah cuma
 * ada-tidaknya tombol; mata yang hafal tata letaknya tak perlu membacanya ulang.
 */
function BalanceTerkunci({
  data,
  roadmap,
  aksi,
  productName,
}: {
  data: BalanceTerkirim;
  roadmap: ReactNode;
  aksi?: ReactNode;
  productName: (productId: UUID) => string;
}) {
  const perProduk = new Map((data.quotation?.items ?? []).map((line) => [line.productId, line]));

  return (
    <Screen lekat={roadmap} aksi={aksi}>
      <SectionTitle
        judul="Daftar produk"
        keterangan={`Slip ${data.quotation?.docNo || "(belum bernomor)"} · hitungan yang dicatat pada kunjungan ini`}
      />

      <Banner
        tone="info"
        icon="lock"
        message="Kunjungan ini sudah selesai, jadi hitungannya tidak bisa diubah lagi. Perbaikan dilakukan dari kantor."
      />

      {data.returnItems.map((item) => {
        const line = perProduk.get(item.productId) ?? null;
        const kembali = item.qtyGood + item.qtyObbf + item.qtySpoiled;
        const laku = line ? Math.max(0, line.qty - kembali) : null;

        return (
          <Card key={item.productId}>
            <View className="flex-row items-center gap-3">
              <ProductThumb nama={productName(item.productId)} />
              <View className="flex-1 gap-0.5">
                <Text size="sm" className="font-semibold text-foreground">
                  {productName(item.productId)}
                </Text>
                <Text size="xs" className="text-hint">
                  {line
                    ? `Dititipkan ${formatNumber(line.qty)} pcs`
                    : "Rincian slip tidak ada di perangkat ini"}
                </Text>
              </View>
              {line ? (
                <Text size="sm" className="font-semibold text-foreground">
                  {formatCurrency(line.unitPrice)}
                </Text>
              ) : null}
            </View>

            {/*
              Kondisi bernilai NOL tetap ditulis, sama seperti di layar isian: di sini nol
              adalah PERNYATAAN hasil menghitung — "rusak: 0" berarti rak sudah diperiksa dan
              tak ada yang rusak. Menyembunyikannya membuat baris yang diperiksa terbaca sama
              dengan baris yang tidak.
            */}
            <View className="gap-1 rounded-xl border border-border bg-muted p-3">
              <Text size="xs" className="font-semibold text-hint">
                Barang yang kembali
              </Text>
              <DataRow label="Bagus" nilai={`${formatNumber(item.qtyGood)} pcs`} pemisah={false} />
              <DataRow label="Dekat exp" nilai={`${formatNumber(item.qtyObbf)} pcs`} pemisah={false} />
              <DataRow label="Rusak" nilai={`${formatNumber(item.qtySpoiled)} pcs`} pemisah={false} />
            </View>

            {/*
              "Laku" MENGAKU tidak tahu bila slipnya tak ada di perangkat. Menghitungnya tanpa
              sisi pembanding berarti menebak angka yang menagih outlet — dan angka yang
              ditebak lebih buruk daripada angka yang absen.
            */}
            <DataRow
              label="Laku"
              nilai={
                laku != null && line
                  ? `${formatNumber(laku)} pcs · ${formatCurrency(laku * line.unitPrice)}`
                  : "—"
              }
              pemisah={false}
            />
          </Card>
        );
      })}

      {data.notes ? (
        <Card>
          <Text size="xs" className="font-semibold text-hint">
            Catatan
          </Text>
          <Text size="sm" className="text-foreground">
            {data.notes}
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}

/**
 * Tombol lengket layar DOKUMEN — meneruskan rantai dari langkah mana pun.
 *
 * Komponen tersendiri, bukan JSX inline: ia dipakai tiga cabang layar ini (isian terkunci,
 * ringkasan, dan keadaan kosong), dan cabang tanpa tombol adalah jalan buntu yang hanya bisa
 * ditinggalkan lewat tombol kembali.
 */
function AksiLangkah({
  outletId,
  activityId,
  sekarang,
  keadaan,
  catatLangkah,
}: {
  outletId: string;
  activityId: string;
  sekarang: VisitStepId;
  keadaan: VisitState;
  /**
   * Tulis penunjuk `checkout` saat rantainya habis. MATI di mode riwayat: penunjuk itu
   * menjawab "sales berhenti di mana pada kunjungan yang sedang dikerjakan", dan kunjungan
   * kemarin tak punya tempat berhenti lagi untuk dicatat.
   */
  catatLangkah: boolean;
}) {
  const berikutnya = langkahBerikutnya(sekarang, keadaan);
  return (
    <Button
      /*
       * Label BERUBAH di ujung rantai (keputusan pemilik proyek): "Lanjut" pada langkah
       * terakhir menjanjikan layar berikutnya yang tidak ada.
       */
      label={berikutnya ? "Lanjut" : "Selesai"}
      icon={berikutnya ? "arrow-right" : undefined}
      onPress={() => {
        if (berikutnya?.route) {
          router.push({
            pathname: berikutnya.route,
            params: paramLangkah(berikutnya, outletId, activityId),
          });
          return;
        }
        if (catatLangkah) syncMetaDao.setVisitStep(activityId, "checkout");
        /*
         * `dismissTo`, bukan `back`: hub ada di dasar tumpukan, dan mengupas kembali ke sana
         * membuang seluruh langkah yang telanjur menumpuk di atasnya — sekaligus bergerak
         * kiri→kanan, arah yang benar untuk "kembali".
         */
        router.dismissTo({ pathname: "/trip/activity/[outletId]", params: { outletId } });
      }}
    />
  );
}

function BalanceForm({
  quotation,
  activityId,
  outletId,
  ringkas,
  productName,
}: {
  quotation: Quotation;
  activityId: string;
  outletId: string;
  ringkas: boolean;
  productName: (productId: UUID) => string;
}) {
  const lines = useMemo(() => quotation.items ?? [], [quotation.items]);
  const [values, setValues] = useState<Record<string, RowValue>>({});
  const [notes, setNotes] = useState("");
  /*
   * Foto bukti perhitungan — OPSIONAL (keputusan pemilik proyek, 24 Agu 2026), diambil di
   * langkah RINGKASAN bersama catatannya. Alasannya sama: yang difoto adalah keadaan RAK
   * sesudah dihitung, dan itu baru bisa dilakukan setelah seluruh raknya selesai.
   */
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  /*
   * Sheet dibuka untuk SATU produk, dan angkanya ditahan sebagai draf sementara di sini
   * sampai ditegaskan. Bila perubahan langsung mengalir ke `values`, membuka sheet karena
   * salah tekan lalu menutupnya akan menandai produk itu "sudah dihitung" tanpa seorang pun
   * menghitungnya — dan tanda itulah yang dipercaya tombol Lanjut di bawah.
   */
  const [sheetUntuk, setSheetUntuk] = useState<string | null>(null);
  const [draf, setDraf] = useState<RowValue>(NILAI_AWAL);
  const vanStock = useVanStock();

  /*
   * Keadaan kunjungan yang menentukan langkah mana yang ADA di roadmap — dibaca dari
   * dokumen, bukan dari state layar. Layar ini hanya terbuka bila memang ada slip terbuka
   * dari kunjungan LAIN, jadi `hasOtherOpenQuotation` pasti benar di sini.
   */
  /*
   * Tagihan beredar dibaca DI SINI walau layar ini tak menagih apa pun (25 Agu 2026): tanpa
   * itu langkah Pembayaran hilang dari roadmap DAN dilewati `langkahBerikutnya` — tepat pada
   * balance konsinyasi yang baru saja menerbitkan tagihannya sendiri, sehingga "Lanjut"
   * melompat ke Checkout melewati uang yang justru sedang ditunggu di depan sales.
   */
  const adaTagihanBeredar = useHasOutstandingInvoice(outletId);
  const keadaanKunjungan: VisitState = {
    hasOtherOpenQuotation: true,
    hasBalanceContent: true,
    hasQuotationContent: false,
    hasOutstandingInvoice: adaTagihanBeredar,
    /*
     * `true` tanpa bertanya, dan itu bukan jalan pintas: layar ini HANYA terbuka bila outlet
     * ini punya slip terbuka, dan slip mana pun sudah cukup membuat langkah Swap punya
     * sesuatu untuk ditunjuk. Membacanya ulang lewat dokumen di sini akan menjawab hal yang
     * sama dengan satu langganan tambahan.
     */
    hasSwappableQuotation: true,
  };

  /**
   * Buka satu langkah lain.
   *
   * `mundur` menentukan OPERASI, bukan sekadar animasi: `dismissTo` mengupas kembali ke layar
   * yang sudah ada di tumpukan (bergeser kiri→kanan) sekaligus membuang langkah di atasnya,
   * sedangkan `push` menumpuk (kanan→kiri). Menyetel animasinya langsung mustahil — ia opsi
   * milik layar TUJUAN, yang belum terpasang saat navigasinya dipanggil.
   */
  const bukaLangkah = (id: VisitStepId, mundur = false) => {
    const tujuan = langkah(id);
    if (!tujuan?.route) return;
    const rute = { pathname: tujuan.route, params: paramLangkah(tujuan, outletId, activityId) };
    if (mundur) router.dismissTo(rute);
    else router.push(rute);
  };
  const [konfirmasiKosongkan, setKonfirmasiKosongkan] = useState(false);

  /*
   * Draf DIPULIHKAN dan disimpan sambil diketik — hitungan rak yang hilang karena baterai
   * habis akan diisi ulang dari INGATAN, bukan dari rak, dan angka ingatan itulah yang
   * menagih outlet. Bentuk payloadnya milik layar ini; yang tak dikenali diperlakukan
   * seperti tidak ada, bukan dilempar.
   */
  const isiDraf = useMemo(() => ({ values, notes, photoUris }), [values, notes, photoUris]);
  const pulihkan = useCallback((payload: unknown) => {
    if (typeof payload !== "object" || payload === null) return;
    const isi = payload as { values?: unknown; notes?: unknown; photoUris?: unknown };
    if (isi.values && typeof isi.values === "object") {
      setValues(isi.values as Record<string, RowValue>);
    }
    if (typeof isi.notes === "string") setNotes(isi.notes);
    if (Array.isArray(isi.photoUris)) {
      setPhotoUris(isi.photoUris.filter((uri): uri is string => typeof uri === "string"));
    }
  }, []);
  const { buang: buangDraf } = useDraft(activityId, "balance-stock", isiDraf, pulihkan);

  /**
   * Lanjut ke langkah berikutnya sesudah balance terkirim.
   *
   * `adaSlipTerbuka: false` — balance inilah yang baru saja menutupnya, jadi menanyakannya
   * ke cache pada detik ini akan membaca keadaan yang sedang berubah.
   *
   * `replace`, bukan `push`: balance sudah terkirim dan tak bisa diulang; meninggalkannya di
   * tumpukan hanya menyediakan tombol kembali menuju layar yang akan berkata "tidak ada yang
   * perlu dihitung".
   */

  const rows = useMemo(
    () =>
      lines.map((line) => {
        /*
         * Ketiadaan entri = BELUM DIHITUNG. Bukan string kosong, bukan nol: yang tak
         * dihitung dianggap LAKU oleh server, jadi satu produk terlewat menagih outlet
         * penuh untuk barang yang masih di raknya. Nol yang DITEGASKAN lewat sheet berbeda
         * artinya, dan kartunya memang tampil berbeda.
         */
        const dihitung = values[line.productId] !== undefined;
        const value = values[line.productId] ?? NILAI_AWAL;
        const good = toQty(value.good);
        const obbf = toQty(value.obbf);
        const spoiled = toQty(value.spoiled);
        const back = good + obbf + spoiled;
        return {
          line,
          value,
          dihitung,
          good,
          obbf,
          spoiled,
          back,
          over: back > line.qty,
          sold: Math.max(0, line.qty - back),
        };
      }),
    [lines, values],
  );

  const over = rows.filter((row) => row.over);
  const soldTotal = rows.reduce((total, row) => total + row.sold * row.line.unitPrice, 0);

  // Pencegatan tombol kembali mati begitu hitungannya tersimpan: layar sukses tak punya
  // langkah isian untuk dikembalikan, dan mengurung sales di sana adalah layar yang macet.

  function submit() {
    setError(null);
    setSaving(true);
    try {
      submitBalance({
        activityId,
        quotationId: quotation.id,
        returnItems: rows.map((row) => ({
          productId: row.line.productId,
          qtyGood: row.good,
          qtyObbf: row.obbf,
          qtySpoiled: row.spoiled,
        })),
        notes: notes.trim() || null,
        photoUris,
      });
      buangDraf();
      /*
       * TIDAK memanggil `lanjut()` di sini (23 Agu 2026, keputusan pemilik proyek). Layar
       * bertahan di langkah ringkasan — yang kini memajang hitungan sebagaimana terkirim —
       * sebab cetak dokumen baru mungkin sesudah balance-nya masuk. Yang memindahkan sales
       * adalah tombol "Lanjut" di sana: satu ketukan yang disengaja, bukan lompatan sendiri.
       */
      setDone(true);
    } catch (err) {
      setError(
        err instanceof FieldMutationError
          ? err.message
          : failureMessage(err, "Balance gagal dicatat. Coba lagi."),
      );
    } finally {
      setSaving(false);
    }
  }

  /*
   * Jendela sempit antara "sudah dikirim" dan "sudah terbaca dari antrean".
   *
   * Sesudah kirim, layar induk berpindah sendiri ke `BalanceTerkirimView` begitu entri
   * antreannya terbaca — tetapi pembacaan itu satu tik di belakang. Tanpa penjaga `done`,
   * satu tik itu merender ulang ringkasan LENGKAP dengan tombol "Simpan hitungan" yang masih
   * hidup, dan hitungan yang sama terkirim dua kali.
   *
   * Ia karena itu membawa bilah langkah dan tombol "Lanjut" seperti layar sesudahnya, bukan
   * banner telanjang: kalau entri antreannya ternyata tak terbaca sama sekali, yang tersisa
   * di layar tetap sesuatu yang bisa ditinggalkan.
   */
  if (done) {
    return (
      <Screen
        lekat={
          <BilahLangkah
            aktifId="balance-summary"
            keadaan={keadaanKunjungan}
            selesai={SELESAI_SAMPAI_BALANCE}
            outletId={outletId}
            activityId={activityId}
          />
        }
        aksi={
          <Button
            label="Lanjut"
            icon="arrow-right"
            onPress={() => lanjutSetelahBalance(outletId, activityId, adaTagihanBeredar)}
          />
        }
      >
        <Banner
          tone="success"
          title="Balance tercatat"
          /*
           * Kalimatnya sempat berbunyi "tagihannya terbit begitu catatan ini terkirim", dan
           * itu tidak lagi benar sejak 22 Agu 2026: tagihan atas qty yang laku dibuat SEKARANG
           * di perangkat, lengkap dengan nilainya, supaya outlet yang membayar di tempat bisa
           * dibuatkan kuitansi walau sales seharian tanpa sinyal. Yang benar-benar menunggu
           * server hanyalah NOMORNYA — dan menyebut tagihannya "belum terbit" akan membuat
           * sales menolak menerima uang yang sudah disodorkan pemilik toko.
           */
          message="Sisa titipan sudah dihitung dan tagihannya sudah tercatat di perangkat — pembayaran bisa langsung diterima. Nomor dokumennya terbit begitu catatan ini terkirim ke kantor."
        />
      </Screen>
    );
  }

  const slipLabel = `Slip ${quotation.docNo || "(belum bernomor)"}`;
  const billingLabel = quotation.status === "PENDING" ? "Akan ditagihkan" : "Nilai yang laku";
  const billingNote =
    quotation.status === "PENDING"
      ? "Invoice terbit atas jumlah ini begitu catatan terkirim."
      : "Slip ini sudah ditagih saat barang diserahkan; balance hanya mengembalikan sisanya.";

  if (ringkas) {
    return (
      <Screen
        lekat={
          <BilahLangkah
            aktifId="balance-summary"
            keadaan={keadaanKunjungan}
            selesai={["check-in", "balance-stock"]}
            outletId={outletId}
            activityId={activityId}
          />
        }
        /*
          Nilai + tombol LENGKET di dasar: ringkasan bisa sepanjang belasan kartu, dan tombol
          yang ikut tergulung menuntut sales menggulung sampai dasar tepat sesudah ia
          menggulung ke bawah untuk memeriksa.
        */
        aksi={
          <>
            <View className="flex-row items-baseline justify-between gap-3">
              <Text size="xs" className="text-hint">
                {billingLabel}
              </Text>
              <Text size="lg" className="font-bold text-foreground">
                {formatCurrency(soldTotal)}
              </Text>
            </View>

            <Button
              label="Simpan hitungan"
              iconLeft="check"
              loading={saving}
              disabled={over.length > 0}
              onPress={submit}
            />
            {/* Jalan mundur DITARUH di layar: hanya yang terlihat yang memberi tahu bahwa
                mundur memang aman di sini. */}
            <Button
              label="Ubah hitungan"
              variant="ghost"
              iconLeft="edit-2"
              onPress={() => bukaLangkah("balance-stock", true)}
            />
          </>
        }
      >
        <SectionTitle
          judul="Periksa hitungan"
          keterangan={`${slipLabel} · belum ada yang terkirim, hitungan masih bisa diubah`}
        />

        <Card>
          <View className="gap-4">
            {rows.map((row) => (
              <View key={row.line.productId} className="gap-1">
                <View className="flex-row items-start justify-between gap-3">
                  <Text size="sm" className="flex-1 font-semibold text-foreground">
                    {productName(row.line.productId)}
                  </Text>
                </View>
                {/* Dititipkan lalu kembali, berdampingan: itu urutan pengurangannya, dan
                    nilai "Laku" di bawah tak bisa diperiksa tanpa kedua angka itu berada di
                    dekatnya. */}
                <Text size="xs" className="text-hint">
                  Dititipkan {formatNumber(row.line.qty)} pcs · kembali{" "}
                  {formatNumber(row.back)} pcs
                </Text>
                {row.back > 0 ? (
                  <Text size="xs" className="text-muted-foreground">
                    Retur: {rincianKembali(row.good, row.obbf, row.spoiled)}
                  </Text>
                ) : null}
                <DataRow
                  label="Laku"
                  nilai={formatCurrency(row.sold * row.line.unitPrice)}
                  catatan={`${formatNumber(row.sold)} pcs × ${formatCurrency(row.line.unitPrice)}`}
                  pemisah={false}
                />
              </View>
            ))}
          </View>

          <DataRow label={billingLabel} nilai={formatCurrency(soldTotal)} catatan={billingNote} />

          {error ? <Banner tone="danger" message={error} /> : null}
        </Card>

        {/*
          Catatan diketik DI LANGKAH INI, bukan di langkah isian (23 Agu 2026, keputusan
          pemilik proyek). Isinya lazimnya menyebut KESELURUHAN hitungan ("dua kardus
          disimpan di gudang belakang"), dan kalimat semacam itu baru terpikir setelah
          seluruh raknya selesai dihitung — bukan saat masih di produk keempat dari delapan.
        */}
        <Card>
          <Input
            label="Catatan (opsional)"
            icon="edit-3"
            placeholder="mis. dua kardus disimpan di gudang belakang"
            value={notes}
            onChangeText={setNotes}
          />
        </Card>

        {/*
          Foto bukti berdiri DI SINI bersama catatannya (24 Agu 2026, keputusan pemilik
          proyek), dan alasannya sama: yang difoto adalah keadaan RAK sesudah dihitung — sisa
          yang dibawa pulang, barang rusak yang dipisahkan — dan itu baru bisa dilakukan
          setelah seluruh raknya selesai dihitung.

          OPSIONAL dengan sengaja: balance adalah dokumen yang SAH tanpa foto, dan
          mewajibkannya berarti hitungan yang sudah benar tertahan di lapangan hanya karena
          kamera perangkat bermasalah.
        */}
        <PhotoEvidence
          value={photoUris}
          onChange={setPhotoUris}
          title="Foto bukti (opsional)"
          hint="Mis. sisa barang yang dibawa pulang. Boleh dilewati."
        />

      </Screen>
    );
  }

  const barisSheet = rows.find((row) => row.line.productId === sheetUntuk) ?? null;
  const belumDihitung = rows.filter((row) => !row.dihitung).length;

  function bukaSheet(productId: string) {
    setDraf(values[productId] ?? NILAI_AWAL);
    setSheetUntuk(productId);
  }

  return (
    <Screen
      /*
        Bilah langkah LENGKET di bawah header, di luar daerah gulir. Ia penunjuk "sedang di
        langkah mana", dan penunjuk yang ikut tergulung hilang persis saat daftar panjang
        membuat orang kehilangan tempat — keadaan yang justru jadi alasan penunjuk itu ada.
      */
      lekat={
        <BilahLangkah
          aktifId={ringkas ? "balance-summary" : "balance-stock"}
          keadaan={keadaanKunjungan}
          selesai={["check-in"]}
          outletId={outletId}
          activityId={activityId}
        />
      }
      /*
        Nilai + tombol LENGKET di dasar. Nilai yang laku berubah pada setiap produk yang
        dihitung, dan angka yang berubah di luar layar tak bisa dipakai memutuskan apa pun —
        sales harus menggulung ke bawah untuk melihat akibat hitungannya, lalu naik lagi
        untuk mengubahnya.
      */
      aksi={
        <>
          <View className="flex-row items-baseline justify-between gap-3">
            <Text size="xs" className="text-hint">
              {belumDihitung > 0
                ? `${formatNumber(belumDihitung)} produk belum dihitung`
                : `${formatNumber(rows.length)} produk sudah dihitung`}
            </Text>
            <Text size="lg" className="font-bold text-foreground">
              {formatCurrency(soldTotal)}
            </Text>
          </View>

          {/*
            Sebab tombol mati DIKATAKAN, bukan sekadar dimatikan: tombol mati tanpa
            keterangan membuat sales mengira aplikasinya rusak, sedangkan yang menyebut
            sebabnya memberi tahu apa yang harus dikerjakan berikutnya.
          */}
          {belumDihitung > 0 ? (
            <Text size="xs" className="text-warning-strong">
              Yang tidak dihitung akan ditagihkan penuh ke outlet ini, jadi hitungannya belum
              bisa dilanjutkan.
            </Text>
          ) : null}

          <Button
            label="Periksa hitungan"
            icon="arrow-right"
            disabled={belumDihitung > 0 || over.length > 0}
            onPress={() => {
              setError(null);
              bukaLangkah("balance-summary");
            }}
          />

          {/*
            Draf sengaja TIDAK ikut terhapus oleh "Hapus data lokal" (keputusan pemilik
            proyek): ia satu-satunya tempat hitungan sales berada, dan menarik ulang dari
            server tak bisa memulihkannya. Ia ikut lengket sebab aksi yang hanya bisa
            ditemukan dengan menggulung sampai dasar tak akan ditemukan orang yang sedang
            bingung.
          */}
          {rows.some((row) => row.dihitung) || notes.trim() ? (
            <Button
              label="Kosongkan hitungan"
              variant="ghost"
              iconLeft="trash-2"
              onPress={() => setKonfirmasiKosongkan(true)}
            />
          ) : null}
        </>
      }
    >
      <SectionTitle
        judul="Daftar produk"
        keterangan={`${slipLabel} · periksa titipan sebelumnya lalu catat sisa yang ada di rak`}
      />

      {rows.map((row) => (
        <Card key={row.line.productId}>
          <View className="flex-row items-center gap-3">
            <ProductThumb nama={productName(row.line.productId)} />
            <View className="flex-1 gap-0.5">
              <Text size="sm" className="font-semibold text-foreground">
                {productName(row.line.productId)}
              </Text>
              <Text size="xs" className="text-hint">
                Dititipkan {formatNumber(row.line.qty)} pcs
              </Text>
            </View>
            <Text size="sm" className="font-semibold text-foreground">
              {formatCurrency(row.line.unitPrice)}
            </Text>
          </View>

          {row.dihitung ? (
            <>
              {/*
                Kondisi bernilai NOL tetap ditulis di kotak ini, berbeda dari layar lain yang
                menyembunyikannya. Di sini nol adalah PERNYATAAN hasil menghitung — "rusak: 0"
                berarti rak sudah diperiksa dan tak ada yang rusak. Menyembunyikannya membuat
                baris yang sudah diperiksa terbaca sama dengan baris yang belum.
              */}
              <View className="gap-1 rounded-xl border border-border bg-muted p-3">
                <Text size="xs" className="font-semibold text-hint">
                  Barang yang kembali
                </Text>
                <DataRow label="Bagus" nilai={`${formatNumber(row.good)} pcs`} pemisah={false} />
                <DataRow label="Dekat exp" nilai={`${formatNumber(row.obbf)} pcs`} pemisah={false} />
                <DataRow label="Rusak" nilai={`${formatNumber(row.spoiled)} pcs`} pemisah={false} />
              </View>

              {row.over ? (
                <Banner
                  tone="warning"
                  message={`Dikembalikan ${formatNumber(row.back)} pcs, padahal slip ini hanya berisi ${formatNumber(row.line.qty)} pcs. Kelebihannya dicatat lewat menu Swap — barang itu sudah tertagih di kunjungan sebelumnya.`}
                />
              ) : (
                <DataRow
                  label="Laku"
                  nilai={`${formatNumber(row.sold)} pcs · ${formatCurrency(row.sold * row.line.unitPrice)}`}
                  pemisah={false}
                />
              )}

              <Button
                label="Ubah"
                variant="muted"
                size="md"
                iconLeft="edit-2"
                onPress={() => bukaSheet(row.line.productId)}
              />
            </>
          ) : (
            <Button
              label="Hitung stok"
              size="md"
              iconLeft="plus"
              onPress={() => bukaSheet(row.line.productId)}
            />
          )}
        </Card>
      ))}

      {error ? <Banner tone="danger" message={error} /> : null}

      <ConfirmDialog
        visible={konfirmasiKosongkan}
        merusak
        judul="Kosongkan hitungan ini?"
        pesan={`Hitungan ${formatNumber(rows.filter((row) => row.dihitung).length)} produk${notes.trim() ? " beserta catatannya" : ""} akan dibuang dari perangkat ini. Rak harus dihitung ulang dari awal, dan tidak ada cara mengembalikannya.`}
        labelKonfirmasi="Kosongkan"
        labelBatal="Biarkan"
        onKonfirmasi={() => {
          setValues({});
          setNotes("");
          setError(null);
          buangDraf();
          setKonfirmasiKosongkan(false);
        }}
        onBatal={() => setKonfirmasiKosongkan(false)}
      />

      {barisSheet ? (
        <CountSheet
          visible
          productName={productName(barisSheet.line.productId)}
          qtySlip={barisSheet.line.qty}
          unitPrice={barisSheet.line.unitPrice}
          /*
           * `null` bila saldo van belum tersalin — sheet menuliskannya apa adanya. Memajang
           * 0 di situ melaporkan van kosong kepada sales yang vannya penuh.
           */
          qtyVan={vanStock ? (vanStock.get(barisSheet.line.productId) ?? 0) : null}
          nilai={draf}
          onUbah={setDraf}
          onSimpan={() => {
            setValues((prev) => ({ ...prev, [barisSheet.line.productId]: draf }));
            setSheetUntuk(null);
          }}
          onTutup={() => setSheetUntuk(null)}
        />
      ) : null}
    </Screen>
  );
}

/** Rincian retur, hanya kondisi yang benar-benar ada isinya — "0 rusak" pada baris yang
 *  seluruhnya bagus menambah angka yang harus dibaca tanpa menambah keterangan apa pun. */
function rincianKembali(good: number, obbf: number, spoiled: number): string {
  const bagian: string[] = [];
  if (good > 0) bagian.push(`${formatNumber(good)} bagus`);
  if (obbf > 0) bagian.push(`${formatNumber(obbf)} dekat exp`);
  if (spoiled > 0) bagian.push(`${formatNumber(spoiled)} rusak`);
  return bagian.join(" · ");
}

/** Kosong tetap kosong — `toQty` hanya dipakai untuk berhitung, tidak untuk mengisi layar. */
function toQty(raw: string): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 0;
}


/**
 * Hitungan balance yang SUDAH dikirim — tampilan baca-saja.
 *
 * <b>Kenapa layar ini ada.</b> Sesudah balance terkirim, slipnya ditandai diretur dan layar
 * isian jatuh ke keadaan "tidak ada yang perlu dihitung". Itu benar sebagai pernyataan
 * pekerjaan, tetapi salah sebagai jawaban: yang mengetuk pil "Balance stock" justru ingin
 * memeriksa angka yang barusan dikirimnya, dan layar kosong tak menyediakan apa pun untuk
 * diperiksa.
 *
 * <b>Tidak bisa diubah, dan itu bukan kekurangan.</b> Mutasi yang sudah mengantre membawa
 * `idempotencyKey` yang menjanjikan badan yang SAMA pada percobaan berikutnya; mengubah
 * isinya membuat server mengembalikan respons percobaan pertama untuk badan yang sudah
 * berbeda. Yang salah dibatalkan dari tab Sinkron lalu dicatat ulang — satu-satunya urutan
 * yang tidak menggandakan dokumen.
 */
function BalanceTerkirimView({
  data,
  outletId,
  activityId,
  aktifId,
  selesai,
  keadaan,
  aksi,
  productName,
}: {
  data: BalanceTerkirim;
  outletId: string;
  activityId: string;
  /**
   * Ketiga hal di bawah DIOPERKAN, tidak ditulis di dalam komponen ini.
   *
   * Sebelumnya ketiganya nilai tetap di sini, dan itu salah begitu layar yang sama melayani
   * kunjungan yang sudah ditutup: roadmap-nya harus menyaring menurut dokumen (`isHistory`),
   * pil aktifnya ikut berpindah bersama `?ringkas=`, dan tombolnya menulis penunjuk `checkout`
   * hanya pada kunjungan yang masih dikerjakan. Yang tahu ketiganya adalah pemanggil.
   */
  aktifId: VisitStepId;
  selesai: readonly VisitStepId[];
  keadaan: VisitState;
  aksi: ReactNode;
  productName: (productId: UUID) => string;
}) {
  const perProduk = new Map((data.quotation?.items ?? []).map((line) => [line.productId, line]));
  const baris = data.returnItems.map((item) => {
    const line = perProduk.get(item.productId) ?? null;
    const kembali = item.qtyGood + item.qtyObbf + item.qtySpoiled;
    return { item, line, kembali, laku: line ? Math.max(0, line.qty - kembali) : null };
  });
  const nilaiLaku = baris.reduce(
    (total, row) => total + (row.laku ?? 0) * (row.line?.unitPrice ?? 0),
    0,
  );

  return (
    <Screen
      lekat={
        <BilahLangkah
          aktifId={aktifId}
          keadaan={keadaan}
          selesai={selesai}
          outletId={outletId}
          activityId={activityId}
        />
      }
      aksi={aksi}
    >

      <SectionTitle
        judul="Hitungan sudah dikirim"
        keterangan={`Slip ${data.quotation?.docNo || "(belum bernomor)"} · sudah di-balance pada kunjungan ini`}
        /*
          Ikon cetak berdiri di layar RINGKASAN, bukan di layar isian: yang diserahkan ke
          pemilik toko adalah rekapnya berikut nilai yang tertagih, bukan daftar hitungan
          rak produk demi produk.
        */
        aksi={<PrintButton dokumen="hitungan balance stock" />}
      />

      {/*
        Keadaan pengiriman disebut apa adanya. "Menunggu terkirim" dan "berhenti mencoba"
        menuntut tindakan yang berbeda — yang satu akan beres sendiri, yang satu tidak akan
        pernah — dan menyamakan keduanya membuat sales menunggu sesuatu yang tak akan datang.
      */}
      {data.macet ? (
        <Banner
          tone="danger"
          icon="alert-triangle"
          message="Hitungan ini berhenti mencoba terkirim. Buka tab Sinkron untuk mencoba lagi, atau batalkan lalu catat ulang."
        />
      ) : data.belumTerkirim ? (
        <Banner
          tone="info"
          icon="upload-cloud"
          message="Hitungan ini masih menunggu terkirim. Isinya sudah tersimpan di perangkat, jadi Anda boleh melanjutkan tanpa jaringan."
        />
      ) : null}

      {baris.map((row) => (
        <Card key={row.item.productId}>
          <View className="flex-row items-center gap-3">
            <ProductThumb nama={productName(row.item.productId)} />
            <View className="flex-1 gap-0.5">
              <Text size="sm" className="font-semibold text-foreground">
                {productName(row.item.productId)}
              </Text>
              <Text size="xs" className="text-hint">
                {row.line
                  ? `Dititipkan ${formatNumber(row.line.qty)} pcs · ${formatCurrency(row.line.unitPrice)}/pcs`
                  : "Rincian slip tidak ada di perangkat ini"}
              </Text>
            </View>
          </View>

          <View className="gap-1 rounded-xl border border-border bg-muted p-3">
            <Text size="xs" className="font-semibold text-hint">
              Barang yang kembali
            </Text>
            <DataRow label="Bagus" nilai={`${formatNumber(row.item.qtyGood)} pcs`} pemisah={false} />
            <DataRow
              label="Dekat exp"
              nilai={`${formatNumber(row.item.qtyObbf)} pcs`}
              pemisah={false}
            />
            <DataRow
              label="Rusak"
              nilai={`${formatNumber(row.item.qtySpoiled)} pcs`}
              pemisah={false}
            />
          </View>

          {/*
            "Laku" hanya dipajang bila slipnya ada di perangkat: ia SELISIH antara qty
            dititipkan dan qty kembali, dan tanpa sisi pertamanya angka itu cuma bisa ditebak.
            Layar yang menebak angka penagihan lebih buruk daripada layar yang mengaku tak tahu.
          */}
          {row.laku === null ? null : (
            <DataRow
              label="Laku"
              nilai={`${formatNumber(row.laku)} pcs · ${formatCurrency(row.laku * (row.line?.unitPrice ?? 0))}`}
              pemisah={false}
            />
          )}
        </Card>
      ))}

      <Card>
        {data.notes ? (
          <View className="gap-1">
            <Text size="xs" className="font-semibold text-hint">
              Catatan
            </Text>
            <Text size="sm" className="text-foreground">
              {data.notes}
            </Text>
          </View>
        ) : null}

        <DataRow
          label={data.quotation?.status === "PENDING" ? "Ditagihkan" : "Nilai yang laku"}
          nilai={formatCurrency(nilaiLaku)}
          catatan={
            data.quotation?.status === "PENDING"
              ? "Tagihan atas jumlah ini sudah tercatat di perangkat; nomornya terbit saat catatan terkirim."
              : "Slip ini sudah ditagih saat barang diserahkan; balance hanya mengembalikan sisanya."
          }
          pemisah={false}
        />

        <EvidencePhotos urls={data.photoUrls} />

        <Banner
          tone="info"
          icon="lock"
          message="Hitungan yang sudah dikirim tidak bisa diubah. Bila keliru, batalkan mutasinya di tab Sinkron lalu catat ulang — mengubah isinya tanpa membatalkan membuat keduanya terkirim."
        />
      </Card>
    </Screen>
  );
}
