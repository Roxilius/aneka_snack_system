import { useCallback, useEffect, useMemo, useRef } from "react";
import { createPriceResolver } from "@anekasnack/calc";
import type { Activity, Outlet, Product, Quotation, UUID } from "@anekasnack/types";
import {
  activitiesDao,
  catalogDao,
  outletsDao,
  priceCodesDao,
  quotationsDao,
  receiptsDao,
  stockBalancesDao,
  swapsDao,
  syncMetaDao,
  tripsDao,
  visitBalancesDao,
  visitDraftsDao,
  invoicesDao,
  outboxDao,
} from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { rakitDokumenKunjungan, type DokumenKunjungan } from "@/src/db/read/visit-docs";

/**
 * Screen → hook → DAO. Bacaan REAKTIF terhadap SQLite, jadi slip yang baru diantre langsung
 * mengubah layar tanpa layar perlu tahu apa pun tentang outbox.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit — tanpa itu inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang.
 */

/**
 * Kunjungan pemilik layar ini — penentu layar boleh diisi atau baca-saja.
 *
 * Dibaca dari cache, BUKAN dititipkan lewat penanda di URL: expo-router menggabungkan
 * parameter pada rute yang sama, jadi penanda lama bisa tertinggal — dan penanda yang salah di
 * sini berarti form yang hidup pada kunjungan yang sudah ditutup.
 *
 * Kembar dengan hook senama di `features/check-in` dan `features/balance-stock`.
 * `features/*` dilarang saling impor, jadi yang dipakai bersama adalah DAO-nya, bukan hooknya
 * — pola yang sama dengan `useDraft` di bawah.
 */
export function useActivity(activityId: UUID | null): { data: Activity | null } {
  const { data } = useLiveQuery(activitiesDao.activitiesQuery());
  return {
    data: useMemo(
      () =>
        activityId
          ? (activitiesDao.toDomain(data).find((row) => row.id === activityId) ?? null)
          : null,
      [data, activityId],
    ),
  };
}

export interface SellableProduct {
  product: Product;
  /** Harga efektif di outlet ini — hasil `@anekasnack/calc`, bukan hitungan layar. */
  price: number;
  /** Sisa van yang layak jual (kondisi `GOOD`). */
  available: number;
}

/**
 * Katalog siap jual untuk satu outlet: produk × harga efektif × sisa van.
 *
 * <b>Harga diresolusi lewat `@anekasnack/calc`, bukan dihitung di layar.</b> Aturan §4.6
 * punya tiga cabang (price code berisi produknya, price code tanpa produknya, outlet tanpa
 * price code), dan server menegakkan aturan yang sama saat slip dikirim (D4). Dua tempat
 * yang menghitungnya dengan cara berbeda berarti slip yang tampak benar di layar lalu
 * ditolak `UNIT_PRICE_MISMATCH` di lapangan.
 *
 * <b>Produk tanpa sisa van tetap DIKEMBALIKAN</b>, bukan disaring diam-diam: layar yang
 * menyembunyikannya membuat sales mengira produknya sudah tak dijual lagi, padahal yang
 * terjadi cuma vannya kosong hari itu. Layar yang memutuskan cara menampilkannya.
 */
export function useVanCatalog(outletId: UUID | null): {
  items: SellableProduct[];
  outlet: Outlet | null;
  vanEmpty: boolean;
} {
  const { data: productRows } = useLiveQuery(catalogDao.productsQuery());
  const { data: outletRows } = useLiveQuery(outletsDao.outletsQuery());
  const { data: priceRows } = useLiveQuery(priceCodesDao.itemsQuery());
  const { data: tripRows } = useLiveQuery(tripsDao.activeTripQuery());

  const outlet = useMemo(
    () =>
      outletId
        ? (outletsDao.toDomain(outletRows).find((row) => row.id === outletId) ?? null)
        : null,
    [outletRows, outletId],
  );

  const vanLocationId = useMemo(
    () => tripsDao.toTripDomain(tripRows)[0]?.vanLocationId ?? null,
    [tripRows],
  );

  /*
   * `deps: [vanLocationId]` WAJIB, dan ketiadaannya adalah bug yang sempat lolos ke
   * perangkat (22 Agu 2026): `useLiveQuery` merakit langganannya SEKALI dari query yang
   * diterimanya, sementara `vanLocationId` masih `null` pada render pertama — trip-nya baru
   * termuat sesudah itu. Tanpa deps, langganan menempel selamanya pada lokasi `""`, dan
   * layar memajang "sisa van 0 pcs" untuk SETIAP produk berapa kali pun disegarkan.
   *
   * Bahayanya berlipat saat trip berganti: langganan yang tak berpindah akan memajang
   * muatan van trip SEBELUMNYA — barang yang sudah dikembalikan ke gudang.
   */
  const { data: balanceRows } = useLiveQuery(
    stockBalancesDao.balancesQuery(vanLocationId ?? ""),
    [vanLocationId],
  );

  const available = useMemo(() => {
    const map = new Map<string, number>();
    if (!vanLocationId) return map;
    for (const balance of stockBalancesDao.toDomain(balanceRows)) {
      // Hanya GOOD: slip memang tidak pernah mengeluarkan barang OBBF/rusak (J14).
      if (balance.condition !== "GOOD") continue;
      map.set(balance.productId, (map.get(balance.productId) ?? 0) + balance.qty);
    }
    return map;
  }, [balanceRows, vanLocationId]);

  /*
   * Price code WALK-IN — dilanggan reaktif, bukan dibaca sekali: ia datang dari `/sync/pull`,
   * dan sales kerap membuka layar ini tepat sesudah menarik sinkron. Pembacaan sekali akan
   * menghargai penjualan pertama hari itu dengan harga dasar lalu diam-diam benar sesudahnya.
   */
  const { data: walkInMetaRows } = useLiveQuery(syncMetaDao.walkInPriceCodeQuery());
  const walkInPriceCodeId = useMemo(
    () => walkInMetaRows[0]?.value ?? null,
    [walkInMetaRows],
  );

  const items = useMemo(() => {
    const resolve = createPriceResolver(priceCodesDao.toDomain(priceRows));
    /*
     * Golongan harga yang dipakai: price code OUTLET bila ada outletnya, price code WALK-IN
     * bila tidak. Keduanya lewat resolver yang SAMA — aturan §4.6 (produk yang tak terdaftar
     * memakai harga dasar) berlaku untuk penjualan di van juga, dan menyalinnya ke cabang
     * sendiri akan menyimpang persis pada cabang yang paling jarang diuji.
     */
    const priceCodeId = outletId ? outlet?.priceCodeId : walkInPriceCodeId;
    return catalogDao
      .toDomain(productRows)
      .map((product) => ({
        product,
        price: resolve(priceCodeId, product.id, product.basePrice),
        available: available.get(product.id) ?? 0,
      }));
  }, [productRows, priceRows, outlet, outletId, walkInPriceCodeId, available]);

  return {
    items,
    outlet,
    // Van yang benar-benar kosong dibedakan dari katalog kosong: yang pertama berarti
    // muat van belum tersinkron, yang kedua berarti perangkat belum pernah menarik apa pun.
    vanEmpty: items.length > 0 && items.every((item) => item.available === 0),
  };
}

/** Slip yang masih terbuka di outlet ini — menutup menu Stock in slip selama ia ada (J10). */
export function useOpenQuotation(outletId: UUID | null): { data: Quotation | null } {
  const { data } = useLiveQuery(quotationsDao.openQuery());
  return {
    data: useMemo(
      () =>
        outletId
          ? (quotationsDao.toDomain(data).find((row) => row.outletId === outletId) ?? null)
          : null,
      [data, outletId],
    ),
  };
}

/**
 * Slip milik SATU kunjungan — dibaca per `activityId`, bukan per outlet.
 *
 * <b>Kenapa ini terpisah dari `useOpenQuotation`.</b> Yang itu menjawab "apa yang masih
 * tertinggal di toko ini SEKARANG"; yang ini menjawab "apa yang diserahkan pada kunjungan
 * INI". Keduanya kebetulan sama selama kunjungannya masih berjalan, dan berbeda begitu
 * kunjungan itu ditutup — slipnya ditandai diretur, hilang dari `openQuery()`, sementara
 * outletnya mungkin sudah punya slip lain dari kunjungan berikutnya.
 *
 * Tanpa pembacaan ini, membuka kembali langkah sebuah kunjungan lama akan memajang dokumen
 * yang berlaku HARI INI seolah-olah dokumen kunjungan tersebut — kesalahan yang tak terlihat
 * sebagai kesalahan, sebab angkanya tetap masuk akal.
 *
 * Bila satu kunjungan punya lebih dari satu slip (mustahil menurut J10, tetapi cache bisa
 * memuat keadaan lama), yang diambil adalah yang TERAKHIR dicatat.
 */
export function useQuotationOfActivity(activityId: string): { data: Quotation | null } {
  // `deps: [activityId]` WAJIB — lihat catatan di `quotationsDao.byActivityQuery`.
  const { data } = useLiveQuery(quotationsDao.byActivityQuery(activityId), [activityId]);
  return {
    data: useMemo(() => quotationsDao.toDomain(data).at(-1) ?? null, [data]),
  };
}

/**
 * Draf isian yang SELAMAT dari aplikasi mati.
 *
 * <b>Kenapa ditulis ke SQLite, bukan disimpan di state saja.</b> State React lenyap begitu
 * prosesnya dibunuh — dan aplikasi lapangan memang dibunuh: baterai habis di tengah jalan,
 * sistem membebaskan memori saat sales membuka kamera atau peta. Sales yang sudah mengisi
 * sepuluh baris lalu menemukan layarnya kosong akan mengisinya lagi dengan angka yang
 * diingatnya, bukan angka yang dihitungnya.
 *
 * <b>Ditulis saat BERUBAH, bukan saat menekan tombol.</b> Menyimpan pada tombol tidak
 * menolong sama sekali di sini: yang hilang justru isian yang belum sempat ditekan tombolnya.
 *
 * <b>Ditunda `JEDA_TULIS`.</b> Satu ketukan stepper menghasilkan satu perubahan state, dan
 * menulis SQLite pada setiap ketukan membuat isian terasa berat persis ketika sales sedang
 * menaikkan angka berkali-kali. Tulisan TERAKHIR tetap dijamin tersimpan lewat pembersihan
 * saat unmount — tanpa itu, meninggalkan layar dalam jeda 400 ms membuang ketikan terakhir.
 */
const JEDA_TULIS = 400;

export function useDraft<T>(
  activityId: string,
  step: string,
  nilai: T,
  /**
   * Dipanggil SEKALI dengan isi draf yang tersimpan, bila ada. Pemanggil yang memutuskan
   * bentuknya sah atau tidak — draf rusak diperlakukan seperti tidak ada, dan JANGAN
   * melempar: draf rusak justru yang paling perlu bisa dibuang oleh pemiliknya.
   */
  onPulihkan: (payload: unknown) => void,
  /**
   * `catatLangkah: false` bila layar ini sedang memajang pekerjaan yang SUDAH selesai.
   *
   * Penunjuk langkah menjawab "sales berhenti di mana"; menulisnya setiap kali layar dibuka
   * membuat langkah yang tuntas ikut tercatat sebagai tempat berhenti, dan "lanjutkan
   * kunjungan" akan selamanya mendarat di sana — pada layar yang tak menyisakan pekerjaan.
   *
   * `enabled: false` mematikan SELURUHNYA — pemulihan, penulisan, dan penunjuk langkah — untuk
   * layar baca-saja (kunjungan yang sudah ditutup). Mematikan `catatLangkah` saja tidak cukup:
   * draf itu milik kunjungan yang sedang BERJALAN, dan memulihkannya ke layar riwayat memajang
   * ketikan hari ini di atas dokumen kemarin. Penulisannya lebih buruk lagi — layar riwayat
   * yang ditinggalkan akan menimpa draf yang belum sempat dikirim dengan state kosongnya.
   */
  opsi?: { catatLangkah?: boolean; enabled?: boolean },
): { buang: () => void } {
  const catatLangkah = opsi?.catatLangkah ?? true;
  const enabled = opsi?.enabled ?? true;
  const sudahDipulihkan = useRef(false);
  const terakhir = useRef(nilai);
  terakhir.current = nilai;

  useEffect(() => {
    if (!enabled || sudahDipulihkan.current) return;
    sudahDipulihkan.current = true;
    /*
     * Penunjuk langkah ditulis bersamaan dengan pemulihan, bukan di layar pemanggil: keduanya
     * menjawab pertanyaan yang sama ("sales ada di mana"), dan memisahkannya berarti satu
     * layar bisa memulihkan draf tanpa mendaftarkan dirinya sebagai tempat untuk kembali.
     */
    if (catatLangkah) syncMetaDao.setVisitStep(activityId, step);
    const draf = visitDraftsDao.find(activityId, step);
    if (draf?.payload != null) onPulihkan(draf.payload);
  }, [activityId, step, onPulihkan, catatLangkah, enabled]);

  useEffect(() => {
    if (!enabled || !sudahDipulihkan.current) return;
    const timer = setTimeout(() => {
      visitDraftsDao.save(activityId, step, terakhir.current, new Date().toISOString());
    }, JEDA_TULIS);
    return () => clearTimeout(timer);
  }, [activityId, step, nilai, enabled]);

  useEffect(() => {
    if (!enabled) return;
    return () => {
      // Tulisan terakhir, tanpa jeda: layar yang ditinggalkan tepat di dalam jeda tak boleh
      // kehilangan ketikan yang sudah terlihat di layarnya.
      visitDraftsDao.save(activityId, step, terakhir.current, new Date().toISOString());
    };
  }, [activityId, step, enabled]);

  return {
    buang: useCallback(() => visitDraftsDao.clearStep(activityId, step), [activityId, step]),
  };
}

/** Umur pencarian entri antrean. Balance kunjungan mana pun di trip ini jauh lebih baru. */
const UMUR_ENTRI_HARI = 30;

/**
 * Dokumen milik satu kunjungan — slip yang dibuatnya, dan balance yang dikerjakannya.
 *
 * Hook tipis di atas `rakitDokumenKunjungan`; seluruh aturannya ada di sana, di `db/read`,
 * supaya ketiga fitur yang membutuhkannya tidak menyalin aturannya masing-masing. Yang
 * disalin hanyalah langganannya — `features/*` dilarang saling impor, dan perakitnya sengaja
 * bukan hook justru supaya tiap fitur melanggan sendiri.
 *
 * <b>Ia yang membuat roadmap mode RIWAYAT mustahil berselisih antar-layar.</b> Ketiga layar
 * langkah menghitung `hasBalanceContent`/`hasQuotationContent` dari jawaban yang sama; kalau masing-masing
 * menyimpulkannya dari dokumen yang kebetulan sudah dipegangnya, pil "Balance stock" bisa ada
 * di layar Stock in slip lalu hilang begitu pilnya sendiri ditekan.
 *
 * Melanggan SELURUH tabel slip, bukan hanya yang terbuka: balance sebuah kunjungan menutup
 * slip yang lahir di kunjungan lain — kerap dari trip berbeda — dan slip itu sudah ditandai
 * diretur sehingga `openQuery()` tak memuatnya.
 */
export function useVisitDocs(
  activityId: string,
  /** Outlet pemilik kunjungan — penentu `adaSlipUntukSwap`; `null` pada rantai walk-in. */
  outletId: string | null = null,
): DokumenKunjungan {
  const sejak = useMemo(
    () => new Date(Date.now() - UMUR_ENTRI_HARI * 24 * 60 * 60 * 1000).toISOString(),
    [],
  );
  const { data: quotationRows } = useLiveQuery(quotationsDao.allQuery());
  /*
   * Dokumen balance yang sudah DIAKUI SERVER. Didahulukan atas payload outbox di dalam
   * perakit: yang dari server adalah dokumen sebagaimana kantor mengetahuinya, dan ia tetap
   * ada di perangkat mana pun — bukan hanya di perangkat yang kebetulan mencatatnya.
   */
  const { data: balanceRows } = useLiveQuery(visitBalancesDao.allQuery());
  /*
   * Kuitansi kunjungan ini — yang lahir di perangkat maupun yang datang dari server; tabelnya
   * satu, dan keduanya berbagi id (J8). Keadaan antreannya dibaca dari outbox di dalam
   * perakit, bukan dari barisnya.
   */
  const { data: receiptRows } = useLiveQuery(receiptsDao.allQuery());
  // `deps: [sejak]` WAJIB — lihat catatan di `outboxDao.sinceQuery`.
  /*
   * Penukaran kunjungan ini — yang lahir di perangkat maupun yang datang dari server;
   * tabelnya satu, dan keduanya berbagi id (J8). Keadaan antreannya dibaca dari outbox
   * di dalam perakit, bukan dari barisnya.
   */
  const { data: swapRows } = useLiveQuery(swapsDao.allQuery());
  const { data: outboxRows } = useLiveQuery(outboxDao.sinceQuery(sejak), [sejak]);

  return useMemo(
    () =>
      rakitDokumenKunjungan(
        activityId,
        quotationsDao.toDomain(quotationRows),
        outboxDao.toDomain(outboxRows),
        visitBalancesDao.toDomain(balanceRows).map((doc) => ({
          activityId: doc.activityId,
          quotationIdRujukan: doc.quotationId,
          returnItems: doc.returnItems,
          notes: doc.notes,
          slipYangDitutup: null,
          /* Sudah ada di cache server = sudah sampai. Tak ada keadaan antrean yang tersisa. */
          belumTerkirim: false,
          macet: false,
        })),
        receiptsDao.toDomain(receiptRows),
        swapsDao.toDomain(swapRows),
        outletId,
      ),
    [activityId, quotationRows, outboxRows, balanceRows, receiptRows, swapRows, outletId],
  );
}

/**
 * Adakah TAGIHAN BEREDAR di outlet ini — penentu munculnya langkah Pembayaran.
 *
 * <b>Kenapa layar ini perlu tahu</b> padahal ia tak menagih apa pun. Bilah roadmap dirakit
 * dari SATU keadaan kunjungan, dan langkah yang tak disebutkan keadaan itu dianggap tidak
 * ada — bukan hanya hilang dari bilahnya, tetapi juga DILEWATI `langkahBerikutnya`. Tanpa
 * pembacaan ini, "Lanjut" dari ringkasan slip melompati Pembayaran langsung ke Checkout,
 * tepat pada slip DIRECT SALE yang baru saja menerbitkan tagihannya sendiri.
 *
 * <b>Kembar dengan milik `features/payment`</b>, dan itu disengaja: `features/*` dilarang
 * saling impor, dan yang dipakai bersama adalah DAO-nya — bukan hook-nya. Aturan
 * penyaringnya WAJIB sama persis dengan yang di sana; kalau berselisih, satu layar
 * menawarkan langkah yang layar berikutnya nyatakan tidak ada.
 */
export function useHasOutstandingInvoice(outletId: UUID | null): boolean {
  const { data } = useLiveQuery(invoicesDao.invoicesQuery());
  return useMemo(
    () =>
      !!outletId &&
      invoicesDao
        .toDomain(data)
        .some(
          (invoice) =>
            invoice.outletId === outletId &&
            invoice.status !== "PAID" &&
            invoice.status !== "VOID" &&
            (invoice.outstandingAmount ?? 0) > 0,
        ),
    [data, outletId],
  );
}

/**
 * Adakah tagihan beredar milik satu penjualan WALK-IN (26 Agu 2026).
 *
 * <b>Tidak bisa menumpang hook di atas</b>, dan sebabnya bukan bentuk melainkan KEBENARAN:
 * tagihan walk-in ber-`outletId` null, jadi "semua tagihan tanpa outlet" akan menggabungkan
 * dua penjualan van yang terbuka bersamaan — dan langkah Pembayaran penjualan yang SUDAH
 * lunas akan terus muncul gara-gara penjualan lain yang belum. Rantainya
 * `activity → slip → tagihan`, sama dengan yang dipakai usecase-nya.
 */
export function useHasOutstandingWalkInInvoice(activityId: UUID | null): boolean {
  const { data: invoiceRows } = useLiveQuery(invoicesDao.invoicesQuery());
  const { data: quotationRows } = useLiveQuery(quotationsDao.allQuery());
  return useMemo(() => {
    if (!activityId) return false;
    const invoiceIds = new Set(
      quotationsDao
        .toDomain(quotationRows)
        .filter((quotation) => quotation.activityId === activityId)
        .map((quotation) => quotation.invoiceId)
        .filter((id): id is string => Boolean(id)),
    );
    if (invoiceIds.size === 0) return false;
    return invoicesDao
      .toDomain(invoiceRows)
      .some(
        (invoice) =>
          invoiceIds.has(invoice.id) &&
          invoice.status !== "PAID" &&
          invoice.status !== "VOID" &&
          (invoice.outstandingAmount ?? 0) > 0,
      );
  }, [invoiceRows, quotationRows, activityId]);
}
