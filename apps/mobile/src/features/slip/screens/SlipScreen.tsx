import { useCallback, useMemo, useState, type ReactNode } from "react";
import { RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import { formatCurrency, formatDateTime, formatNumber } from "@anekasnack/format";
import type { LineItem, Quotation } from "@anekasnack/types";
import type { PenyegaranLapangan } from "@/src/shared/lib/field-refresh";
import { failureMessage } from "@/src/shared/lib/failure-message";
import { labelProduk } from "@/src/shared/lib/product-label";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, DataRow, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { IconBadge } from "@/src/shared/ui/IconBadge";
import { Input } from "@/src/shared/ui/Input";
import { PhotoEvidence } from "@/src/shared/ui/PhotoEvidence";
import { ProductThumb } from "@/src/shared/ui/ProductThumb";
import { Screen } from "@/src/shared/ui/Screen";
import { Sheet } from "@/src/shared/ui/Sheet";
import { StepperJumlah } from "@/src/shared/ui/StepperJumlah";
import { Text } from "@/src/shared/ui/Text";
import {
  useActivity,
  useHasOutstandingInvoice,
  useHasOutstandingWalkInInvoice,
  useDraft,
  useOpenQuotation,
  useQuotationOfActivity,
  useVanCatalog,
  useVisitDocs,
  type SellableProduct,
} from "../hooks";
import { FieldMutationError, submitSlip } from "../mutations";
import { syncMetaDao } from "@/src/db/dao";
import {
  isVisitLocked,
  langkah,
  langkahBerikutnya,
  paramLangkah,
  ruteHub,
  type VisitState,
  type VisitStepId,
} from "@/src/shared/lib/visit-flow";
import { ConfirmDialog } from "@/src/shared/ui/ConfirmDialog";
import { EvidencePhotos } from "@/src/shared/ui/EvidencePhotos";
import { BilahLangkah } from "@/src/shared/ui/BilahLangkah";
import { PrintButton } from "@/src/shared/ui/PrintButton";

/**
 * STOCK IN SLIP — menyerahkan barang ke sebuah toko, dititipkan atau dijual langsung.
 *
 * Delapan aturan yang membentuk layar ini:
 *
 * 1. **Mode dipilih SEBELUM mengisi, bukan sesudah.** Konsinyasi dan direct sale
 *    menghasilkan akibat yang berbeda pada uang — yang satu menunda tagihan sampai balance,
 *    yang satu menerbitkannya seketika — dan pilihan yang tersembunyi di bawah tombol Simpan
 *    akan ditekan tanpa dibaca.
 * 2. **Harga TIDAK bisa diketik.** Ia datang dari daftar harga outlet (`@anekasnack/calc`,
 *    aturan §4.6) dan server memeriksanya ulang saat slip dikirim (D4). Isian harga di sini
 *    hanya akan melahirkan slip yang tampak benar di layar lalu ditolak di lapangan.
 * 3. **Sisa van dipajang di tiap baris**, dan jumlah yang melebihinya ditolak sebelum
 *    mengantre — begitu entri tersimpan, yang menemukan cacatnya adalah server, lima
 *    percobaan kemudian.
 * 4. **Slip terbuka menutup layar ini** (J10) — tetapi apa yang dipajang bergantung pada
 *    siapa yang membuatnya; lihat aturan 7.
 * 5. **Nilai totalnya dipajang sebelum dikirim.** Untuk direct sale itu jumlah yang akan
 *    ditagihkan hari ini; untuk konsinyasi, nilai barang yang ditinggal di toko orang.
 * 6. **Layar ini menyegarkan MUATAN VAN-nya sendiri** (22 Agu 2026). Sebelumnya sisa van
 *    hanya ditarik `refreshFieldData()` yang jalan di tab lain, sehingga van yang baru
 *    dimuat gudang tampil NOL di sini — dan satu-satunya saran layar adalah pergi ke
 *    layar lain lebih dulu. Itu jalan buntu: yang membutuhkan datanya justru tak bisa
 *    memintanya.
 * 7. **Slip terbuka milik KUNJUNGAN INI bukan penghalang, melainkan HASIL** (22 Agu 2026).
 *    Sebelumnya keduanya diperlakukan sama: satu banner "Hitung sisanya dulu" berikut tombol
 *    menuju Balance stock. Pada slip yang baru saja dibuat sales sendiri beberapa menit lalu,
 *    kalimat itu menyuruhnya menghitung sisa barang yang belum sempat dijual toko — dan
 *    tombolnya mengantarnya ke sana dengan satu ketukan, menghasilkan dokumen balance yang
 *    mengembalikan barang yang baru saja diserahkan. Pembedanya `activityId`.
 * 8. **Ringkasan adalah LANGKAH KEDUA, bukan dialog** (22 Agu 2026, keputusan pemilik
 *    proyek). Slip menggerakkan stok dan menerbitkan tagihan; yang ditandatangani sales
 *    adalah angka yang sudah dilihatnya utuh, bukan angka yang tergulung di balik papan
 *    ketik. Kembali dari ringkasan mengembalikan form beserta isiannya — lihat `../steps`.
 */

export function SlipScreen({
  outletId,
  activityId,
  ringkas,
  penyegaran,
}: {
  /**
   * `null` = PENJUALAN di depan van (walk-in, 26 Agu 2026).
   *
   * Tiga hal berubah karenanya, dan ketiganya diturunkan dari nilai ini saja: harga datang
   * dari price code walk-in, pilihan "titipkan / tagihkan" HILANG (walk-in wajib langsung
   * ditagihkan — barang tak bisa dititipkan kepada orang yang tak akan dikunjungi lagi), dan
   * identitas pembeli ikut dikirim sebab ia satu-satunya identitas yang dipunyai dokumennya.
   */
  outletId: string | null;
  activityId: string;
  /**
   * `true` = langkah RINGKASAN (`?ringkas=1` di URL), bukan state di dalam layar ini.
   *
   * Ringkasan berdiri sebagai langkah roadmap tersendiri (23 Agu 2026): itu yang membuat
   * "kembali ke langkah sebelumnya" cukup SATU mekanisme — ketuk pil — tanpa pencegatan
   * tombol kembali yang dulu harus dipasang di tiap layar dan tetap bisa tertukar dengan
   * gestur menggulung.
   */
  ringkas: boolean;
  /**
   * Penyegaran data lapangan — dirakit di lapisan `app` dan dioperkan sebagai PROP:
   * orkestratornya (`src/sync/field`) mengimpor `features/*`, jadi fitur tak boleh
   * menunjuk balik ke sana. Pola yang sama dengan tab Trip dan Rencana kunjungan.
   */
  penyegaran: PenyegaranLapangan;
}) {
  const router = useRouter();
  const { items, outlet, vanEmpty } = useVanCatalog(outletId);
  /*
   * DUA pembacaan, dan bedanya menentukan kebenaran layar ini.
   *
   * `slipKunjungan` = slip yang lahir di kunjungan INI, dibaca per `activityId`. Ia yang
   * dipajang sebagai dokumen, dan ia tetap ketemu walau kunjungannya sudah ditutup — slip
   * yang sudah di-balance hilang dari `openQuery()` tetapi tetap ada di tabelnya.
   *
   * `slipTerbukaOutlet` = slip yang masih tertinggal di toko ini SEKARANG. Ia yang menutup
   * layar isian (J10), dan hanya bila pemiliknya kunjungan LAIN.
   *
   * Sebelum dipisah, keduanya dibaca dari satu sumber — sehingga membuka kembali langkah
   * kunjungan lama memajang dokumen yang berlaku hari ini seolah-olah milik kunjungan itu.
   */
  const { data: slipKunjungan } = useQuotationOfActivity(activityId);
  const { data: slipTerbukaOutlet } = useOpenQuotation(outletId);
  /*
   * Kunjungan yang sudah DITUTUP membuat layar ini baca-saja — dan yang paling penting, ia
   * MEMUTUS cadangan `slipTerbukaOutlet`.
   *
   * Itu akar bug yang dirombak 23 Agu 2026: membuka kembali kunjungan kemarin memakai slip
   * terbuka outlet ini sebagai cadangan, sehingga layar memajang dokumen yang berlaku HARI INI
   * seolah-olah milik kunjungan itu — atau, bila outletnya sedang tak punya slip terbuka,
   * memajang form kosong yang bisa diisi untuk kunjungan yang tak menerima kiriman apa pun lagi.
   */
  const { data: kunjungan } = useActivity(activityId);
  const riwayat = kunjungan != null && isVisitLocked(kunjungan);
  const openQuotation = riwayat ? slipKunjungan : (slipKunjungan ?? slipTerbukaOutlet);

  const walkIn = !outletId;
  const [qty, setQty] = useState<Record<string, string>>({});
  /*
   * Walk-in lahir SUDAH ber-`withInvoice`, dan pilihannya tidak ditawarkan sama sekali:
   * barang tak bisa dititipkan kepada pembeli perorangan yang tak akan dikunjungi lagi.
   * Bakunya di sini, bukan hanya di layar, supaya draf lama yang kebetulan menyimpan `false`
   * tak menghidupkan kembali bentuk yang ditolak server (`WALK_IN_REQUIRES_INVOICE`).
   */
  const [withInvoice, setWithInvoice] = useState(walkIn);
  const [notes, setNotes] = useState("");
  /**
   * Identitas pembeli — hanya pada walk-in, tempat ia SATU-SATUNYA identitas yang dipunyai
   * dokumen. Opsional: pembeli yang lewat sering tak ingin menyebut namanya, dan menahan
   * penjualan karenanya berarti kehilangan transaksi demi kolom yang tak menagih apa pun.
   */
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  /*
   * Foto bukti barang yang diserahkan — OPSIONAL (keputusan pemilik proyek, 24 Agu 2026),
   * dan diambil di langkah RINGKASAN bersama catatannya. Alasannya sama: yang difoto adalah
   * KESELURUHAN penyerahan, dan itu baru bisa dilakukan setelah seluruh barangnya terkumpul —
   * bukan saat masih menghitung produk keempat dari delapan.
   */
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [konfirmasiKosongkan, setKonfirmasiKosongkan] = useState(false);

  /*
   * Draf DIPULIHKAN dan disimpan sambil diketik. Bentuk payloadnya milik layar ini, dan
   * pembacaannya dijaga sendiri: draf yang bentuknya tak dikenal (versi aplikasi lama,
   * berkas rusak) diperlakukan seperti tidak ada, bukan dilempar — draf rusak justru yang
   * paling perlu bisa dibuang pemiliknya.
   */
  const draf = useMemo(
    () => ({ qty, withInvoice, notes, photoUris, customerName, customerPhone }),
    [qty, withInvoice, notes, photoUris, customerName, customerPhone],
  );
  const pulihkan = useCallback(
    (payload: unknown) => {
      if (typeof payload !== "object" || payload === null) return;
      const isi = payload as {
        qty?: unknown;
        withInvoice?: unknown;
        notes?: unknown;
        photoUris?: unknown;
        customerName?: unknown;
        customerPhone?: unknown;
      };
      if (isi.qty && typeof isi.qty === "object") setQty(isi.qty as Record<string, string>);
      /*
       * Walk-in TIDAK memulihkan `withInvoice` — nilainya dikunci `true`. Draf yang lahir
       * sebelum penguncian itu (atau dari layar outlet) akan menghidupkan kembali bentuk yang
       * pasti ditolak server, dan sales tak punya pemilih apa pun untuk membetulkannya.
       */
      if (!walkIn && typeof isi.withInvoice === "boolean") setWithInvoice(isi.withInvoice);
      if (typeof isi.notes === "string") setNotes(isi.notes);
      if (typeof isi.customerName === "string") setCustomerName(isi.customerName);
      if (typeof isi.customerPhone === "string") setCustomerPhone(isi.customerPhone);
      if (Array.isArray(isi.photoUris)) {
        setPhotoUris(isi.photoUris.filter((uri): uri is string => typeof uri === "string"));
      }
    },
    [walkIn],
  );
  /*
   * `catatLangkah` mati begitu slip kunjungan ini SUDAH ada.
   *
   * Penunjuk langkah menjawab "sales berhenti di mana", dan menulisnya setiap kali layar ini
   * dibuka membuat langkah yang sudah SELESAI ikut tercatat sebagai tempat berhenti. Akibatnya
   * terlihat langsung: sekali layar ini pernah dilihat, "lanjutkan kunjungan" dari Rencana
   * kunjungan akan selamanya mendarat di sini — pada slip yang sudah dibuat, tanpa satu pun
   * pekerjaan tersisa.
   */
  /** Ada isian yang bisa diperiksa — itu yang memunculkan langkah Ringkasan slip. */
  const chosenAda = Object.values(qty).some((nilai) => toQty(nilai) > 0);

  const slipKunjunganIni = slipKunjungan != null;

  /*
   * Keadaan kunjungan yang menentukan langkah mana yang ADA di roadmap. Dibaca dari dokumen,
   * bukan dari state layar: roadmap dan layar yang dituju pilnya harus membaca jawaban yang
   * sama, kalau tidak sales diantar ke layar yang berkata pekerjaannya tidak ada.
   *
   * `hasOtherOpenQuotation` sengaja mengecualikan slip kunjungan ini — barangnya baru saja
   * diserahkan, dan sisanya dihitung pada kunjungan BERIKUTNYA.
   */
  /*
   * Dokumen kunjungan ini — dipakai HANYA oleh mode riwayat, dan sengaja lewat perakit yang
   * sama dengan kedua layar langkah lain. Menyimpulkan roadmap dari apa yang kebetulan sudah
   * dipegang layar ini (`slipKunjungan`) akan menghilangkan pil "Balance stock" pada kunjungan
   * yang memang menghitung sisa titipan — dan sales tak punya jalan lain menuju hitungan itu.
   */
  const dokumen = useVisitDocs(activityId, outletId);
  /*
   * Tagihan beredar dibaca DI SINI, walau layar ini tak menagih apa pun (25 Agu 2026).
   *
   * Bilah roadmap dirakit dari SATU keadaan kunjungan, dan langkah yang tak disebut keadaan
   * itu bukan cuma hilang dari bilahnya — ia juga DILEWATI `langkahBerikutnya`. Tanpa
   * pembacaan ini, "Lanjut" dari ringkasan slip melompati Pembayaran langsung ke Checkout,
   * tepat pada slip DIRECT SALE yang baru saja menerbitkan tagihannya sendiri.
   */
  /*
   * Dua pembacaan, dan yang dipakai ditentukan ada-tidaknya outlet. Walk-in tak bisa memakai
   * yang pertama: tagihannya ber-`outletId` null, jadi jawabannya akan selalu `false` dan
   * langkah Pembayaran hilang tepat pada penjualan yang PASTI menagih.
   */
  const adaTagihanOutlet = useHasOutstandingInvoice(outletId);
  const adaTagihanWalkIn = useHasOutstandingWalkInInvoice(outletId ? null : activityId);
  const adaTagihanBeredar = outletId ? adaTagihanOutlet : adaTagihanWalkIn;

  const keadaanKunjungan: VisitState = useMemo(
    () =>
      riwayat
        ? {
            isWalkIn: walkIn,
            hasOtherOpenQuotation: false,
            hasBalanceContent: dokumen.balance != null,
            hasQuotationContent: dokumen.slipDibuat != null,
            hasReceiptContent: dokumen.payments.length > 0,
            hasSwappableQuotation: dokumen.adaSlipUntukSwap,
            hasSwapContent: dokumen.swaps.length > 0,
            /* Jejak checkout — alasannya di `CheckInScreen`. */
            hasCheckoutContent:
              kunjungan?.status === "COMPLETED" && kunjungan.serviceType === "NORMAL",
            isHistory: true,
          }
        : {
            isWalkIn: walkIn,
            hasOtherOpenQuotation: openQuotation != null && !slipKunjunganIni,
            /*
             * Balance kunjungan INI, bukan ada-tidaknya slip terbuka: hitungan yang sudah
             * dikirim tetap punya pilnya, dan tanpa ini pil Balance stock lenyap dari
             * roadmap begitu slipnya ditandai `is_returned`.
             */
            hasBalanceContent: dokumen.balance != null,
            hasQuotationContent: slipKunjunganIni || chosenAda,
            hasOutstandingInvoice: adaTagihanBeredar,
            hasReceiptContent: dokumen.payments.length > 0,
            /*
             * Langkah Swap berdiri di ANTARA slip dan pembayaran, jadi ia harus disebut di
             * sini juga — bukan hanya demi bilahnya: langkah yang tak disebut keadaan ini
             * DILEWATI `langkahBerikutnya`, dan "Lanjut" dari ringkasan slip akan melompati
             * penukaran yang justru sedang dibicarakan pemilik toko.
             */
            hasSwappableQuotation: dokumen.adaSlipUntukSwap,
            hasSwapContent: dokumen.swaps.length > 0,
          },
    [
      riwayat,
      walkIn,
      dokumen,
      openQuotation,
      slipKunjunganIni,
      chosenAda,
      adaTagihanBeredar,
      kunjungan,
    ],
  );
  const { buang: buangDraf } = useDraft(activityId, "stock-in-slip", draf, pulihkan, {
    catatLangkah: !slipKunjunganIni,
    /*
     * MATI TOTAL pada kunjungan yang sudah ditutup. Draf `stock-in-slip` milik kunjungan yang
     * sedang berjalan; memulihkannya di sini memajang ketikan hari ini di atas dokumen kemarin,
     * dan menuliskannya saat layar ditinggalkan akan menimpa ketikan itu dengan state kosong.
     */
    enabled: !riwayat,
  });

  /*
   * Bilah langkah dirakit SEKALI lalu dipakai seluruh cabang layar ini — isian, ringkasan,
   * maupun "barang sudah diserahkan". Sebelumnya ia hanya ada di cabang isian, dan cabang
   * lain menjadi jalan buntu: tak ada tombol, tak ada pil, dan satu-satunya jalan keluar
   * adalah tombol kembali yang meninggalkan kunjungan menggantung.
   */
  const LANGKAH_SELESAI: VisitStepId[] = slipKunjunganIni
    ? ["check-in", "stock-in-slip", "slip-summary"]
    : ["check-in"];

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

  const roadmap = (
    <BilahLangkah
        aktifId={ringkas ? "slip-summary" : "stock-in-slip"}
        keadaan={keadaanKunjungan}
        selesai={LANGKAH_SELESAI}
        outletId={outletId}
        activityId={activityId}
      />
  );

  /**
   * Pindah ke langkah berikutnya, atau kembali ke layar kunjungan bila rantainya habis.
   *
   * `replace`, bukan `push`: slip sudah terkirim dan tak bisa diulang, jadi meninggalkannya
   * di tumpukan hanya menyediakan tombol kembali menuju layar yang akan menolaknya.
   *
   * Saat rantai habis, penunjuk langkah disetel ke `checkout` — langkah terakhir yang
   * layarnya belum ada. Tanpa penanda itu, layar kunjungan membaca penunjuk lama
   * (`stock-in-slip`) lalu melempar sales kembali ke sini, dan keduanya saling melempar
   * tanpa henti.
   */
  const lanjutDari = useCallback(
    (sekarang: VisitStepId) => {
      const berikutnya = langkahBerikutnya(sekarang, keadaanKunjungan);
      if (berikutnya?.route) {
        router.push({
          pathname: berikutnya.route,
          params: paramLangkah(berikutnya, outletId, activityId),
        });
        return;
      }
      /*
       * Penunjuk langkah TIDAK ditulis saat menelusuri kunjungan yang sudah ditutup: ia
       * menjawab "sales berhenti di mana pada kunjungan yang sedang dikerjakan", dan
       * kunjungan kemarin tak punya tempat berhenti lagi untuk dicatat.
       */
      if (!riwayat) syncMetaDao.setVisitStep(activityId, "checkout");
      /*
       * `dismissTo`, bukan `replace`: hub sudah ada di dasar tumpukan, dan mengupas kembali
       * ke sana membuang seluruh langkah di atasnya sekaligus bergerak kiri→kanan — arah
       * yang benar untuk "kembali ke ringkasan kunjungan".
       */
      router.dismissTo(ruteHub(outletId));
    },
    [router, outletId, activityId, keadaanKunjungan, riwayat],
  );

  /** Langkah yang layarnya sedang terbuka — satu-satunya pembeda kedua cabang di bawah. */
  const langkahSekarang: VisitStepId = ringkas ? "slip-summary" : "stock-in-slip";

  /**
   * Tombol lengket layar DOKUMEN — dipakai langkah isian maupun ringkasan.
   *
   * Satu tombol untuk keduanya, dan itu bukan penghematan: begitu slipnya tercatat, kedua
   * langkah sama-sama tak punya apa pun untuk dikirim, jadi satu-satunya pekerjaan yang
   * tersisa di sana adalah meneruskan. Labelnya BERUBAH di ujung rantai (keputusan pemilik
   * proyek) — "Lanjut" pada langkah terakhir menjanjikan layar berikutnya yang tidak ada.
   *
   * Langkah sekarang mengikuti `?ringkas=`, bukan ditetapkan mati: pil Ringkasan slip tetap
   * ada, jadi "Lanjut" dari langkah isian harus mendarat di sana lebih dulu. Melompatinya
   * membuat pil itu hanya bisa dicapai dengan menekannya sendiri, dan urutan yang dijanjikan
   * bilah roadmap berhenti dipatuhi tombolnya.
   */
  const aksiDokumen = useMemo(() => {
    const berikutnya = langkahBerikutnya(langkahSekarang, keadaanKunjungan);
    return (
      <Button
        label={berikutnya ? "Lanjut" : "Selesai"}
        icon={berikutnya ? "arrow-right" : undefined}
        onPress={() => lanjutDari(langkahSekarang)}
      />
    );
  }, [langkahSekarang, keadaanKunjungan, lanjutDari]);

  const chosen = useMemo(
    () =>
      items
        .map((item) => ({ item, qty: toQty(qty[item.product.id] ?? "") }))
        .filter((row) => row.qty > 0),
    [items, qty],
  );
  const total = chosen.reduce((sum, row) => sum + row.qty * row.item.price, 0);
  const totalPcs = chosen.reduce((sum, row) => sum + row.qty, 0);
  const overStock = chosen.filter((row) => row.qty > row.item.available);

  /*
   * Nama produk dicari lewat katalog yang SUDAH dilanggan layar ini, bukan lewat langganan
   * kedua di dalam kartu ringkasan — pola yang sama dengan tab Sinkron. Baris slip yang lahir
   * di perangkat memang tak membawa `productName` (server tak membutuhkannya), sedangkan
   * baris yang datang dari server membawanya; yang dari server didahulukan sebab ia POTRET
   * nama saat dokumennya terbit, dan itulah nama yang tertulis di kertas yang dipegang toko.
   */
  const namaBaris = useMemo(() => {
    const katalog = new Map(items.map((item) => [item.product.id, item.product.name]));
    return (line: LineItem) => labelProduk(line.productName ?? katalog.get(line.productId));
  }, [items]);

  // Pencegatan tombol kembali mati begitu slipnya tersimpan: layar sukses tak punya langkah
  // isian untuk dikembalikan, dan mengurung sales di sana adalah layar yang terasa macet.

  /*
   * <b>Layar ringkasan MENAHAN sales sesudah kirim</b> (23 Agu 2026, keputusan pemilik
   * proyek). Sebelumnya Simpan langsung melompat ke langkah berikutnya lewat satu banner
   * "Slip tersimpan"; sekarang layar bertahan di langkah ringkasan dan berganti menjadi
   * dokumennya, sebab cetak dokumen baru mungkin SESUDAH slipnya terbit — dan sales yang
   * sudah dilempar maju harus mencari jalan kembali untuk mencetak kertas yang justru
   * ditunggu pemilik toko di depannya. Tombolnya yang berubah, bukan layarnya: "Periksa
   * sebelum kirim" → kirim → "Lanjut".
   *
   * Karena itu tak ada lagi cabang `done` tersendiri. Slip yang baru disimpan LANGSUNG
   * menjadi slip terbuka outlet ini — barisnya disisipkan optimistic sebelum terkirim — jadi
   * cabang di bawah inilah yang menangkapnya, dan `done` hanya menambahkan kalimat berhasil.
   *
   * Dua keadaan, bukan satu. Slip terbuka milik KUNJUNGAN LAIN adalah penghalang: barang
   * dari kunjungan sebelumnya masih di rak, dan menumpuk slip kedua di atasnya membuat
   * "berapa yang tersisa di toko ini" tak lagi punya jawaban tunggal. Slip terbuka milik
   * kunjungan INI adalah hasil pekerjaan yang barusan selesai — sales kembali ke layarnya
   * untuk MEMERIKSA, dan yang dibutuhkannya adalah dokumennya, bukan peringatan.
   */
  /*
   * Kunjungan yang sudah DITUTUP berhenti di sini: yang ada hanyalah dokumennya, dan tak ada
   * satu pun cabang di bawah yang boleh dicapai — semuanya berujung pada isian.
   *
   * `slipKunjungan` kosong seharusnya mustahil (pil "Stock in slip" memang tak muncul pada
   * kunjungan yang tak menerbitkan slip), tetapi rutenya tetap bisa dituju langsung setelah
   * aplikasi dimatikan sistem. Layar MENGAKU tidak tahu alih-alih membuka form: form di sana
   * menjanjikan pengiriman yang pasti ditolak server.
   */
  if (riwayat && !openQuotation) {
    return (
      <Screen lekat={roadmap} aksi={aksiDokumen}>
        <EmptyState
          icon="file-text"
          pesan="Kunjungan ini tidak menyerahkan barang, atau slipnya belum tersalin ke perangkat. Buka tab Sinkron selagi ada jaringan."
        />
      </Screen>
    );
  }

  if (openQuotation) {
    /*
     * <b>DUA langkah, dua tampilan</b> — dan yang menentukan adalah ADA-TIDAKNYA baris slip,
     * bukan sudah-tidaknya kunjungan ditutup.
     *
     * Perbedaan itu penting dan sempat salah (23 Agu 2026). Aplikasi belum bisa menutup
     * kunjungan sama sekali — checkout belum dibangun — sehingga kunjungan yang punya slip
     * praktis SELALU masih `STARTED`. Mengikat baca-saja pada "kunjungan sudah ditutup"
     * membuat kedua pil jatuh ke tampilan yang sama, persis gejala yang dilaporkan.
     *
     * Ikatan yang benar adalah barisnya: `create-quotation` menyisipkan slip ke SQLite dan
     * MENGURANGI muatan van pada detik sales menekan kirim — jauh sebelum apa pun sampai ke
     * server. Sejak detik itu isian tak boleh hidup lagi, sebab `POST /quotations` tak punya
     * pasangan `PUT`: kiriman kedua melahirkan slip KEDUA, bukan memperbaiki yang pertama.
     *
     * Yang membedakan kedua layar: `SlipTerkunci` memajang apa yang DIKETIK sales, produk
     * demi produk dalam bentuk yang sama dengan saat ia mengetiknya; `SlipOfThisVisit`
     * memajang DOKUMENNYA — nomor, jenis penyerahan, total — dan di sanalah ikon cetak
     * berdiri. Menyatukan keduanya membuat pil "Stock in slip" mengantar ke layar yang tak
     * pernah dilihat sales saat mengisinya.
     */
    if (openQuotation.activityId === activityId) {
      return ringkas ? (
        <SlipOfThisVisit
          quotation={openQuotation}
          outletName={outlet?.name}
          lineLabel={namaBaris}
          roadmap={roadmap}
          aksi={aksiDokumen}
          catatanSukses={
            done
              ? withInvoice
                ? "Penjualan tercatat di perangkat. Nomor dokumen dan tagihannya terbit begitu catatan ini terkirim ke kantor."
                : "Titipan tercatat di perangkat. Tagihannya baru terbit saat sisanya dihitung pada kunjungan berikutnya."
              : undefined
          }
        />
      ) : (
        <SlipTerkunci
          quotation={openQuotation}
          outletName={outlet?.name}
          lineLabel={namaBaris}
          roadmap={roadmap}
          aksi={aksiDokumen}
        />
      );
    }
    return (
      <Screen lekat={roadmap}>
        <Banner
          tone="warning"
          icon="rotate-ccw"
          title="Masih ada titipan yang belum dihitung"
          message={`Slip ${openQuotation.docNo || "sebelumnya"} di outlet ini belum di-balance. Hitung sisanya dulu — satu outlet hanya boleh punya satu slip terbuka, supaya sisa titipan di rak selalu punya satu angka yang benar.`}
        />
        {/*
          Jalannya DISEDIAKAN, tidak sekadar disebut. Peringatan yang menyuruh membuka menu
          lain sambil menutup layarnya adalah jalan buntu: yang membacanya harus kembali dua
          layar lalu mencari menu yang namanya baru saja ia baca. Kesalahan yang sama pernah
          ada di banner "muatan van kosong" di layar ini.

          `replace`, bukan `push`: layar ini tak bisa dikerjakan sebelum balance selesai,
          jadi meninggalkannya di tumpukan hanya menyediakan tombol kembali menuju layar
          yang akan menolak lagi.
        */}
        <Button
          label="Hitung sisa titipan sekarang"
          iconLeft="rotate-ccw"
          /*
           * MUNDUR: Balance stock berdiri SEBELUM Stock in slip di alur, jadi geraknya
           * kiri→kanan. Arah yang benar di sini bukan hiasan — ia satu-satunya isyarat
           * non-teks bahwa sales sedang dikembalikan ke pekerjaan yang terlewat, bukan
           * didorong maju ke pekerjaan baru.
           */
          onPress={() =>
            router.dismissTo({
              pathname: "/trip/activity/balance",
              params: { outletId, activityId, ringkas: "0" },
            })
          }
        />
      </Screen>
    );
  }

  /**
   * Mode penyerahan diserahkan sebagai ARGUMEN, bukan dibaca dari state.
   *
   * Sejak 23 Agu 2026 ia dipilih lewat dialog tepat sebelum kirim (keputusan pemilik
   * proyek), jadi nilai yang menentukan dokumen adalah yang barusan diketuk — bukan sakelar
   * yang mungkin diubah sepuluh menit lalu lalu terlupa. `setWithInvoice` tetap dipanggil
   * supaya layar sukses menyebut jenis dokumen yang benar.
   */
  function submit(pilihJualLangsung: boolean) {
    setWithInvoice(pilihJualLangsung);
    setError(null);
    setSaving(true);
    try {
      submitSlip({
        activityId,
        outletId,
        items: chosen.map((row) => ({
          productId: row.item.product.id,
          qty: row.qty,
          unitPrice: row.item.price,
        })),
        confirmWithInvoice: pilihJualLangsung,
        /*
         * Identitas pembeli hanya ikut pada walk-in. Pada slip outlet server MENGABAIKANNYA —
         * yang tersimpan adalah potret nama toko dari master — jadi mengirimnya di sana cuma
         * menaruh nilai yang tak pernah dibaca ke dalam payload yang mengantre.
         */
        customerName: walkIn ? customerName.trim() || null : null,
        customerPhone: walkIn ? customerPhone.trim() || null : null,
        notes: notes.trim() || null,
        photoUris,
      });
      buangDraf();
      /*
       * TIDAK memanggil `lanjut()` di sini (23 Agu 2026, keputusan pemilik proyek). Layar
       * bertahan di langkah ringkasan yang kini memajang dokumennya, sebab cetak dokumen baru
       * mungkin sesudah slipnya terbit. Yang memindahkan sales adalah tombol "Lanjut" di
       * layar itu — satu ketukan yang disengaja, bukan lompatan yang terjadi sendiri.
       */
      setDone(true);
    } catch (err) {
      setError(
        err instanceof FieldMutationError
          ? err.message
          : failureMessage(err, "Slip gagal dibuat. Coba lagi."),
      );
    } finally {
      setSaving(false);
    }
  }

  if (ringkas) {
    return (
      <SlipReview
        roadmap={roadmap}
        rows={chosen}
        total={total}
        totalPcs={totalPcs}
        outletName={outlet?.name}
        walkIn={walkIn}
        error={error}
        saving={saving}
        onSubmit={submit}
        notesValue={notes}
        onNotesChange={setNotes}
        photoUris={photoUris}
        onPhotosChange={setPhotoUris}
        onBack={() => bukaLangkah("stock-in-slip", true)}
      />
    );
  }

  return (
    <Screen
      lekat={roadmap}
      aksi={
        <>
          {/*
            Nilai total ikut LENGKET bersama tombolnya (23 Agu 2026, keputusan pemilik
            proyek). Ia angka yang berubah pada setiap ketukan stepper, dan angka yang
            berubah di luar layar tidak bisa dipakai memutuskan apa pun — sales harus
            menggulung ke bawah untuk melihat akibat dari isian yang baru saja diketiknya,
            lalu menggulung naik lagi untuk mengubahnya.
          */}
          <View className="flex-row items-baseline justify-between gap-3">
            <Text size="xs" className="text-hint">
              {formatNumber(chosen.length)} produk · {formatNumber(totalPcs)} pcs
            </Text>
            <Text size="lg" className="font-bold text-foreground">
              {formatCurrency(total)}
            </Text>
          </View>

          <Button
            label={chosen.length === 0 ? "Lewati, tidak ada titipan" : "Periksa sebelum kirim"}
          icon="arrow-right"
          disabled={overStock.length > 0}
          onPress={() => {
            setError(null);
            if (chosen.length === 0) {
              buangDraf();
              /*
               * Dari langkah ISIAN, bukan dari ringkasan: tak ada satu pun baris yang
               * diisi, jadi `hasQuotationContent` mati dan langkah Ringkasan slip memang tidak ada.
               * Menyebut "slip-summary" di sini akan meminta langkah sesudah pil yang tak
               * berdiri di roadmap mana pun.
               */
              lanjutDari("stock-in-slip");
              return;
            }
              bukaLangkah("slip-summary");
            }}
          />

          {/*
            Draf sengaja TIDAK ikut terhapus oleh "Hapus data lokal" di Setelan (keputusan
            pemilik proyek): ia satu-satunya tempat ketikan sales berada, dan menarik ulang
            dari server tak bisa memulihkannya. Karena itu ia butuh jalan keluar MANUAL —
            tanpa ini, isian yang telanjur salah tak punya satu pun cara dibuang.

            Ia ikut LENGKET bersama tombol utamanya: aksi yang hanya bisa ditemukan dengan
            menggulung sampai dasar tak akan ditemukan orang yang justru sedang bingung.
            Muncul hanya bila ada yang bisa dibuang — tombol yang tak melakukan apa pun
            lebih membingungkan daripada tombol yang absen.
          */}
          {chosen.length > 0 || notes.trim() ? (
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

      <SectionTitle
        judul={walkIn ? "Jual dari van" : "Serahkan barang"}
        keterangan={
          walkIn
            ? "Pembeli perorangan · harga mengikuti daftar harga walk-in"
            : outlet
              ? `${outlet.name} · harga mengikuti daftar harga outlet ini`
              : undefined
        }
      />

      {/*
        Identitas pembeli hanya ada pada walk-in, dan hanya di langkah ISIAN — di ringkasan ia
        sudah tak bisa diubah lagi bersama barangnya. Ia OPSIONAL: pembeli yang lewat sering
        tak ingin menyebut namanya, dan menahan penjualan demi kolom yang tak menagih apa pun
        berarti kehilangan transaksi yang sudah di depan mata.
      */}
      {walkIn ? (
        <Card>
          <Input
            label="Nama pembeli (opsional)"
            icon="user"
            placeholder="mis. Ibu Sari"
            value={customerName}
            onChangeText={setCustomerName}
          />
          <Input
            label="Nomor telepon (opsional)"
            icon="phone"
            keyboardType="phone-pad"
            placeholder="mis. 0811-2233-4455"
            value={customerPhone}
            onChangeText={setCustomerPhone}
          />
        </Card>
      ) : null}

      {vanEmpty ? (
        <Banner
          tone="warning"
          icon="truck"
          message="Muatan van tercatat kosong di perangkat ini. Bila gudang baru saja memuatnya, tarik layar ini ke bawah selagi ada jaringan."
        />
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon="download-cloud"
          tone="warning"
          pesan="Katalog produk belum tersalin ke perangkat ini. Buka tab Sinkron selagi ada jaringan."
        />
      ) : (
        items.map((item) => (
          <Card key={item.product.id}>
            {/*
              Thumbnail disamakan dengan layar Balance stock: kedua layar memajang daftar
              produk yang dipindai mata sambil berdiri di depan rak, dan baris yang bentuknya
              berbeda antar-layar menuntut sales membaca ulang tata letaknya tiap berpindah.
              Gambarnya sendiri belum ada di data mana pun — `ProductThumb` jatuh ke ubin ikon
              + inisial sampai TECH_DEBT T-19 lunas.
            */}
            <View className="flex-row items-center gap-3">
              <ProductThumb nama={item.product.name} />
              <View className="flex-1 gap-0.5">
                <Text size="sm" className="font-semibold text-foreground">
                  {item.product.name}
                </Text>
                <Text size="xs" className="text-hint">
                  {formatCurrency(item.price)}/pcs · sisa van {formatNumber(item.available)} pcs
                </Text>
              </View>
            </View>

            {/*
              `maks` diisi sisa van: menekan + sampai melewati isi van pasti berujung
              `STOCK_INSUFFICIENT`, dan stepper yang berhenti sendiri di batasnya menyebut
              batas itu tanpa satu pun kalimat galat. Mengetik tetap bisa melewatinya — dan
              memang harus bisa, sebab peringatan di bawah adalah satu-satunya tempat sales
              diberi tahu bahwa jalan keluarnya top-up, bukan mengurangi angka begitu saja.
            */}
            <StepperJumlah
              nilai={qty[item.product.id] ?? ""}
              onUbah={(next) =>
                setQty((prev) => ({ ...prev, [item.product.id]: next }))
              }
              maks={item.available}
              accessibilityLabel={`Jumlah diserahkan ${labelProduk(item.product.name)}`}
            />

            {toQty(qty[item.product.id] ?? "") > item.available ? (
              <Banner
                tone="warning"
                message={`Muatan van tinggal ${formatNumber(item.available)} pcs. Kurangi jumlahnya, atau ajukan top-up lebih dulu.`}
              />
            ) : null}
          </Card>
        ))
      )}
      
      {chosen.length === 0 || overStock.length > 0 ? (
        <Card>
            {chosen.length === 0 ? (
              <Text size="xs" className="text-hint">
                Belum ada barang yang dipilih. Isi jumlah pada produk yang diserahkan ke toko ini.
              </Text>
            ) : null}
            {overStock.length > 0 ? (
              <Text size="xs" className="text-hint">
                {formatNumber(overStock.length)} produk melebihi sisa van. Kurangi jumlahnya, atau
                ajukan top-up lebih dulu.
              </Text>
            ) : null}
            {error ? <Banner tone="danger" message={error} /> : null}
        </Card>
      ) : null }



      {/*
        `ConfirmDialog`, bukan langsung dibuang: yang hilang adalah ketikan, dan ketikan yang
        hilang karena salah tekan tidak bisa dikembalikan dari mana pun. Pesannya menyebut
        APA yang hilang — "Yakin?" tak menambah apa pun yang belum diketahui penekannya.
      */}
      <ConfirmDialog
        visible={konfirmasiKosongkan}
        merusak
        judul="Kosongkan isian slip ini?"
        pesan={`${formatNumber(chosen.length)} produk yang sudah dipilih${notes.trim() ? " beserta catatannya" : ""} akan dibuang dari perangkat ini. Tidak ada cara mengembalikannya, dan slipnya belum pernah dikirim ke mana pun.`}
        labelKonfirmasi="Kosongkan"
        labelBatal="Biarkan"
        onKonfirmasi={() => {
          setQty({});
          setNotes("");
          setError(null);
          buangDraf();
          setKonfirmasiKosongkan(false);
        }}
        onBatal={() => setKonfirmasiKosongkan(false)}
      />
    </Screen>
  );
}

/**
 * LANGKAH 2 — apa yang akan terkirim, seluruhnya terlihat sekaligus.
 *
 * Hanya baris yang benar-benar diisi yang muncul: ringkasan yang mengulang seluruh katalog
 * beserta nolnya menuntut pemeriksaan yang sama melelahkannya dengan form, dan pemeriksaan
 * yang melelahkan adalah pemeriksaan yang dilewati.
 *
 * Isian catatan sengaja tidak ikut ke sini sebagai isian melainkan sebagai TEKS: langkah ini
 * untuk memeriksa, dan isian yang masih bisa diketik di halaman konfirmasi membuat batas
 * antara "sudah final" dan "masih draf" hilang.
 */
function SlipReview({
  rows,
  total,
  totalPcs,
  outletName,
  walkIn,
  error,
  saving,
  onSubmit,
  onBack,
  roadmap,
  notesValue,
  onNotesChange,
  photoUris,
  onPhotosChange,
}: {
  rows: { item: SellableProduct; qty: number }[];
  total: number;
  totalPcs: number;
  outletName?: string;
  /**
   * Penjualan di depan van (26 Agu 2026) — pilihan "titip dulu" HILANG di sini.
   *
   * Bukan dimatikan: konsinyasi kepada pembeli perorangan berarti barang ditinggal untuk
   * dihitung pada kunjungan berikutnya kepada orang yang tak akan dikunjungi lagi, dan
   * pilihan mati yang tak pernah bisa dipilih hanya membuat sales mencari sebabnya. Yang
   * tersisa satu tombol, jadi lembarnya pun tak perlu bertanya apa-apa.
   */
  walkIn: boolean;
  /** Catatan diketik DI SINI, bukan di langkah isian — lihat catatan di bawah. */
  notesValue: string;
  onNotesChange: (nilai: string) => void;
  /** Foto bukti — OPSIONAL, diambil di langkah ini dengan alasan yang sama seperti catatan. */
  photoUris: string[];
  onPhotosChange: (uris: string[]) => void;
  error: string | null;
  saving: boolean;
  onSubmit: (jualLangsung: boolean) => void;
  onBack: () => void;
  /** Bilah langkah — dioperkan sebagai slot; lihat `SlipOfThisVisit`. */
  roadmap: ReactNode;
}) {
  const [pilihMode, setPilihMode] = useState(false);

  return (
    <Screen
      lekat={roadmap}
      /*
        Tombol kirim LENGKET di dasar layar: ringkasan bisa sepanjang belasan baris, dan
        tombol yang ikut tergulung menuntut sales menggulung sampai dasar hanya untuk
        melanjutkan — sesudah ia baru saja menggulung ke bawah untuk memeriksa.
      */
      aksi={
        <>
          <Button
            /*
             * Walk-in melewati lembar pilihan sama sekali: hanya ada SATU cara menyerahkan
             * barang di depan van, dan lembar yang menawarkan satu tombol cuma menambah satu
             * ketukan di depan pembeli yang sedang menunggu. Labelnya menyebut apa yang
             * benar-benar terjadi — tagihan terbit seketika.
             */
            label={walkIn ? "Jual & terbitkan tagihan" : "Kirim slip"}
            iconLeft={walkIn ? "file-text" : "send"}
            loading={saving}
            onPress={() => (walkIn ? onSubmit(true) : setPilihMode(true))}
          />
          {/* Jalan mundur DITARUH di layar, bukan diserahkan pada tombol kembali perangkat:
              hanya yang terlihat yang memberi tahu bahwa mundur memang aman di sini. */}
          <Button label="Ubah isian" variant="ghost" iconLeft="edit-2" onPress={onBack} />
        </>
      }
    >
      {/*
        Mode penyerahan ditanyakan DI SINI, tepat sebelum kirim (23 Agu 2026, keputusan
        pemilik proyek) — bukan lagi sebagai sakelar di puncak layar isian.

        Yang membuatnya lebih baik bukan jumlah ketukan melainkan KETERBACAANNYA: konsinyasi
        dan jual langsung menghasilkan akibat berbeda pada uang, dan sakelar yang diketuk di
        awal lalu ditinggal sepuluh menit sambil menghitung barang akan terlupa. Pertanyaan
        yang menghadang tepat sebelum dokumen terbit mustahil dilewati tanpa dijawab.
      */}
      <Sheet
        visible={pilihMode}
        judul="Barang ini diserahkan sebagai apa?"
        keterangan="Pilihan ini menentukan kapan tagihannya terbit, dan tidak bisa diubah setelah terkirim."
        onTutup={() => setPilihMode(false)}
      >
        <Button
          label="Titip dulu (konsinyasi)"
          iconLeft="package"
          variant="muted"
          onPress={() => {
            setPilihMode(false);
            onSubmit(false);
          }}
        />
        <Text size="xs" className="text-hint">
          Tagihan terbit nanti, saat sisanya dihitung pada kunjungan berikutnya.
        </Text>

        <Button
          label="Jual langsung"
          iconLeft="file-text"
          onPress={() => {
            setPilihMode(false);
            onSubmit(true);
          }}
        />
        <Text size="xs" className="text-hint">
          Invoice terbit hari ini beserta jatuh temponya.
        </Text>
      </Sheet>

      <SectionTitle
        judul="Periksa sebelum kirim"
        keterangan={
          outletName
            ? `${outletName} · belum ada yang terkirim, isian masih bisa diubah`
            : walkIn
              ? "Penjualan di van · tagihannya terbit seketika dan wajib dibayar lunas"
              : "Belum ada yang terkirim, isian masih bisa diubah"
        }
      />

      <Card>
        <View className="gap-3">
          {rows.map((row) => (
            <LineRow
              key={row.item.product.id}
              name={labelProduk(row.item.product.name)}
              qty={row.qty}
              unitPrice={row.item.price}
            />
          ))}
        </View>

        <DataRow
          label="Nilai barang"
          nilai={formatCurrency(total)}
          catatan={`${formatNumber(rows.length)} produk · ${formatNumber(totalPcs)} pcs`}
          pemisah={false}
        />
      </Card>

      {/*
        Catatan diketik DI LANGKAH INI, bukan di langkah isian (23 Agu 2026, keputusan
        pemilik proyek). Alasannya jadi masuk akal begitu isinya dilihat: catatan lazimnya
        menyebut KESELURUHAN penyerahan ("dua kardus disimpan di gudang belakang"), dan
        kalimat semacam itu baru terpikir setelah seluruh barangnya terlihat sekaligus —
        bukan saat masih menghitung produk keempat dari delapan.
      */}
      <Card>
        <Input
          label="Catatan (opsional)"
          icon="edit-3"
          placeholder="mis. titip dulu, balance minggu depan"
          value={notesValue}
          onChangeText={onNotesChange}
        />
      </Card>

      {/*
        Foto bukti berdiri DI SINI bersama catatannya (24 Agu 2026, keputusan pemilik proyek),
        dan alasannya sama: yang difoto adalah KESELURUHAN penyerahan — kardus yang sudah
        ditata di rak — dan itu baru bisa dilakukan setelah barangnya terkumpul, bukan saat
        masih menghitung produk keempat dari delapan.

        OPSIONAL dengan sengaja, berbeda dari foto barang gratis yang wajib: slip adalah
        dokumen yang SAH tanpa foto, dan mewajibkannya berarti barang yang benar-benar
        diserahkan tidak tercatat sama sekali hanya karena kamera perangkat bermasalah — di
        tempat yang justru paling sering bersinyal buruk.
      */}
      <PhotoEvidence
        value={photoUris}
        onChange={onPhotosChange}
        title="Foto bukti (opsional)"
        hint="Mis. barang yang sudah ditata di rak. Boleh dilewati."
      />

      {error ? <Banner tone="danger" message={error} /> : null}
    </Screen>
  );
}

/**
 * Slip yang dibuat pada kunjungan yang SEDANG dibuka — dokumennya, bukan peringatan.
 *
 * Tidak ada tombol menuju Balance stock di sini, dan itu keputusan yang sengaja: menghitung
 * sisa titipan beberapa menit setelah barangnya diserahkan akan mengembalikan seluruh barang
 * itu ke van dan menutup slipnya. Balance dikerjakan pada KUNJUNGAN BERIKUTNYA, dan menu-nya
 * ada di layar kunjungan saat itu.
 *
 * `docNo` tidak pernah dikarang. Slip yang lahir offline memang belum bernomor — deretnya
 * milik server — dan nomor karangan akan terbaca sebagai dokumen yang sudah terbit di kantor.
 */
/**
 * Langkah ISIAN sesudah slipnya tercatat — bentuk form, tanpa satu pun kendali.
 *
 * <b>Kenapa bukan langsung memajang dokumennya.</b> Isian dan ringkasan adalah dua langkah
 * berbeda, dan tetap berbeda sesudah slipnya tercatat: yang ini menjawab "apa yang saya ketik
 * di sini", yang satunya "dokumen apa yang lahir karenanya" — dan di layar itulah ikon cetak
 * berdiri. Sales yang kembali memeriksa mencari barisnya dalam bentuk yang sama dengan saat
 * ia mengetiknya: kartu produk, satu jumlah per kartu.
 *
 * <b>Jumlahnya dipajang sebagai ANGKA, bukan stepper yang dimatikan.</b> Stepper ber-`disabled`
 * tetap diumumkan "tombol" oleh pembaca layar dan tetap memberi bayangan sasaran sentuh — dua
 * janji yang tidak akan ditepati. Aturan yang sama dipakai pil roadmap di `VisitRoadmap`.
 *
 * <b>Hanya baris yang ada di dokumen</b>, bukan seluruh katalog van: produk yang tidak
 * diserahkan memang tak punya isian untuk dilihat, dan sisa van hari ini tak mengatakan apa
 * pun tentang van pada hari kunjungan itu.
 */
function SlipTerkunci({
  quotation,
  outletName,
  lineLabel,
  roadmap,
  aksi,
}: {
  quotation: Quotation;
  outletName?: string;
  lineLabel: (line: LineItem) => string;
  roadmap: ReactNode;
  aksi?: ReactNode;
}) {
  const lines = quotation.items ?? [];
  const totalPcs = lines.reduce((sum, line) => sum + line.qty, 0);

  return (
    <Screen lekat={roadmap} aksi={aksi}>
      <SectionTitle
        judul="Barang yang diserahkan"
        keterangan={
          outletName
            ? `${outletName} · ${formatNumber(lines.length)} produk · ${formatNumber(totalPcs)} pcs`
            : `${formatNumber(lines.length)} produk · ${formatNumber(totalPcs)} pcs`
        }
      />

      {/*
        Sebab isiannya mati DIKATAKAN, dan sebabnya bukan "kunjungan sudah selesai" melainkan
        "slipnya sudah tercatat" — muatan van sudah berkurang pada detik sales menekan kirim.
        Kalimat yang menyebut kunjungan akan terbaca salah pada kunjungan yang justru masih
        berjalan, dan sales akan mencari cara menutupnya supaya bisa mengedit.
      */}
      <Banner
        tone="info"
        icon="lock"
        message="Slip ini sudah tercatat dan muatan van sudah berkurang, jadi isiannya tidak bisa diubah lagi. Salah jumlah diperbaiki lewat kantor, bukan dengan mengirim ulang."
      />

      {lines.length === 0 ? (
        /* Dokumen tanpa rincian BUKAN dokumen kosong — ia dokumen yang barisnya belum
           tersalin ke perangkat ini, dan mengaku begitu lebih baik daripada daftar kosong
           yang terbaca sebagai slip tanpa isi. */
        <EmptyState
          icon="download-cloud"
          tone="warning"
          pesan="Rincian slip ini belum tersalin ke perangkat. Buka tab Sinkron selagi ada jaringan."
        />
      ) : (
        lines.map((line, index) => (
          <Card key={`${line.productId}-${index}`}>
            <View className="flex-row items-center gap-3">
              <ProductThumb nama={lineLabel(line)} />
              <View className="flex-1 gap-0.5">
                <Text size="sm" className="font-semibold text-foreground">
                  {lineLabel(line)}
                </Text>
                <Text size="xs" className="text-hint">
                  {formatCurrency(line.unitPrice)}/pcs
                </Text>
              </View>
            </View>

            {/* Kotak angka menempati slot yang sama dengan stepper saat layar ini masih
                bisa diisi — mata yang hafal tata letaknya menemukan jumlahnya di tempat
                yang sama, tanpa tombol yang menjanjikan perubahan. */}
            <View className="flex-row items-baseline justify-between rounded-xl border border-border bg-muted px-3.5 py-2.5">
              <Text size="xs" className="text-hint">
                Jumlah diserahkan
              </Text>
              <Text size="lg" className="font-bold text-foreground">
                {formatNumber(line.qty)} pcs
              </Text>
            </View>
          </Card>
        ))
      )}

      {quotation.notes ? (
        <Card>
          <Text size="xs" className="font-semibold text-hint">
            Catatan
          </Text>
          <Text size="sm" className="text-foreground">
            {quotation.notes}
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}

function SlipOfThisVisit({
  quotation,
  outletName,
  lineLabel,
  roadmap,
  aksi,
  catatanSukses,
}: {
  quotation: Quotation;
  outletName?: string;
  lineLabel: (line: LineItem) => string;
  /**
   * Kalimat berhasil, hanya pada kunjungan yang slipnya BARU SAJA disimpan di layar ini.
   *
   * Ia tidak dipajang saat layar yang sama dibuka kembali belakangan: "Slip tersimpan" pada
   * dokumen berumur dua jam terbaca seolah baru saja terjadi, dan sales yang membuka ulang
   * untuk mencetak akan mengira ia tak sengaja mengirim ulang.
   */
  catatanSukses?: string;
  /**
   * Bilah langkah dioperkan sebagai SLOT, bukan dirakit di sini: ia butuh `outletId`,
   * `activityId`, dan router milik layar induk. Tanpa bilah ini cabang ini adalah jalan
   * buntu — slipnya sudah dibuat, tak ada satu pun tombol, dan satu-satunya jalan keluar
   * adalah tombol kembali yang meninggalkan kunjungan menggantung.
   */
  roadmap: ReactNode;
  /**
   * Tombol Lanjut/Selesai mode riwayat; `undefined` pada kunjungan yang masih berjalan —
   * di sana rantainya digerakkan oleh langkah yang dikirim, bukan oleh tombol di layar ini.
   */
  aksi?: ReactNode;
}) {
  const lines = quotation.items ?? [];
  const totalPcs = lines.reduce((sum, line) => sum + line.qty, 0);
  // `SUCCESS` = direct sale (invoicenya terbit bersama slip), `PENDING` = konsinyasi yang
  // tagihannya menunggu balance. Pembedaan itu yang menentukan apakah toko ini sudah punya
  // utang hari ini — pertanyaan pertama yang diajukan pemilik toko begitu barang diturunkan.
  const directSale = quotation.status === "SUCCESS";

  return (
    <Screen lekat={roadmap} aksi={aksi}>
      {catatanSukses ? (
        <Banner tone="success" title="Slip tersimpan" message={catatanSukses} />
      ) : null}

      <SectionTitle
        judul="Barang sudah diserahkan"
        keterangan={
          outletName
            ? `${outletName} · dicatat pada kunjungan ini`
            : "Dicatat pada kunjungan ini"
        }
        /*
          Ikon cetak berdiri di layar RINGKASAN, bukan di layar isian: yang diserahkan ke
          pemilik toko adalah dokumennya — bernomor, bertotal — bukan daftar ketikan sales.
        */
        aksi={<PrintButton dokumen="stock in slip" />}
      />

      <Card>
        <View className="flex-row items-start gap-3.5">
          <IconBadge icon="check" tone="success" />
          <View className="flex-1 gap-0.5">
            <Text size="base" className="font-semibold text-foreground">
              {quotation.docNo ? `Slip ${quotation.docNo}` : "Slip belum bernomor"}
            </Text>
            {quotation.createdAt ? (
              <Text size="xs" className="text-muted-foreground">
                {formatDateTime(quotation.createdAt, quotation.createdTz)}
              </Text>
            ) : null}
            {quotation.docNo ? null : (
              <Text size="xs" className="text-hint">
                Nomornya terbit di kantor begitu catatan ini terkirim.
              </Text>
            )}
          </View>
          <Chip
            label={directSale ? "Jual langsung" : "Konsinyasi"}
            tone={directSale ? "info" : "warning"}
          />
        </View>

        {lines.length === 0 ? (
          /* Dokumen tanpa rincian BUKAN dokumen kosong — ia dokumen yang isinya belum
             tersalin ke perangkat ini. Menampilkan daftar kosong akan melaporkan slip yang
             tidak menyerahkan apa pun, dan itu pernyataan yang lebih salah daripada mengaku
             tidak tahu. */
          <Banner
            tone="info"
            message="Rincian barangnya belum tersalin ke perangkat ini. Buka tab Sinkron selagi ada jaringan untuk menariknya."
          />
        ) : (
          <View className="gap-3 border-border border-t pt-3.5">
            {lines.map((line, index) => (
              <LineRow
                // Kunci memakai indeks BESERTA id produk: satu slip boleh memuat dua baris
                // untuk produk yang sama, dan id produk sendirian bukan kunci yang unik.
                key={`${line.productId}-${index}`}
                name={lineLabel(line)}
                qty={line.qty}
                unitPrice={line.unitPrice}
              />
            ))}
          </View>
        )}

        <DataRow
          label={directSale ? "Ditagihkan hari ini" : "Nilai barang yang dititipkan"}
          nilai={formatCurrency(quotation.subtotal)}
          catatan={
            lines.length === 0
              ? undefined
              : `${formatNumber(lines.length)} baris · ${formatNumber(totalPcs)} pcs`
          }
        />

        {quotation.notes ? (
          <View className="gap-1 border-border border-t pt-3">
            <Text size="xs" className="text-muted-foreground">
              Catatan
            </Text>
            <Text size="sm" className="text-foreground">
              {quotation.notes}
            </Text>
          </View>
        ) : null}

        <EvidencePhotos urls={quotation.photoUrls ?? []} />
      </Card>

      <Banner
        tone="info"
        icon="info"
        message={
          directSale
            ? "Satu outlet hanya boleh punya satu slip terbuka, jadi penyerahan berikutnya di sini baru bisa dicatat setelah slip ini ditutup lewat Balance stock — biasanya pada kunjungan berikutnya."
            : "Sisa titipan ini dihitung pada kunjungan BERIKUTNYA lewat menu Balance stock. Menghitungnya sekarang akan mengembalikan barang yang baru saja diserahkan."
        }
      />
    </Screen>
  );
}

/** Satu baris barang: nama, jumlah × harga satuan, lalu nilainya. Dipakai ringkasan dan slip
 *  yang sudah tersimpan — keduanya menjawab pertanyaan yang sama, jadi bentuknya sama. */
function LineRow({ name, qty, unitPrice }: { name: string; qty: number; unitPrice: number }) {
  return (
    <View className="flex-row items-start justify-between gap-4">
      <View className="flex-1 gap-0.5">
        <Text size="sm" className="font-semibold text-foreground">
          {name}
        </Text>
        <Text size="xs" className="text-hint">
          {formatNumber(qty)} pcs × {formatCurrency(unitPrice)}
        </Text>
      </View>
      <Text size="base" className="shrink font-semibold text-foreground">
        {formatCurrency(qty * unitPrice)}
      </Text>
    </View>
  );
}


function toQty(raw: string): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 0;
}
