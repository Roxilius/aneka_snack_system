import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Activity, Product, Quotation, UUID } from "@anekasnack/types";
import {
  activitiesDao,
  catalogDao,
  invoicesDao,
  outboxDao,
  quotationsDao,
  receiptsDao,
  swapsDao,
  visitBalancesDao,
  stockBalancesDao,
  syncMetaDao,
  tripsDao,
  visitDraftsDao,
} from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { rakitDokumenKunjungan, type DokumenKunjungan } from "@/src/db/read/visit-docs";

/**
 * Screen → hook → DAO, reaktif terhadap SQLite: begitu balance diantre, usecase membuang
 * slipnya dari cache dan layar ini berpindah sendiri ke keadaan "tidak ada yang perlu
 * dihitung" — tanpa layar tahu apa pun tentang outbox.
 */

/**
 * Kunjungan pemilik layar ini — penentu layar boleh diisi atau baca-saja.
 *
 * Dibaca dari cache, BUKAN dititipkan lewat penanda di URL: expo-router menggabungkan
 * parameter pada rute yang sama, jadi penanda lama bisa tertinggal — dan penanda yang salah di
 * sini berarti form hitungan rak yang hidup pada kunjungan yang sudah ditutup.
 *
 * Kembar dengan hook senama di `features/check-in` dan `features/slip`. `features/*` dilarang
 * saling impor, jadi yang dipakai bersama adalah DAO-nya, bukan hooknya.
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

/**
 * Slip yang masih tertinggal di sebuah outlet — dan `null` di sini adalah JAWABAN, bukan
 * kekosongan yang harus disembunyikan: ia yang membuat menu Balance stock hilang.
 *
 * Hanya SATU yang dikembalikan meski cache memuat lebih. Invarian "satu slip terbuka per
 * outlet" ditegakkan server (J10); bila ia pernah terlanggar, yang ditawarkan adalah yang
 * TERLAMA — dokumen yang paling lama menggantung.
 */
export function useOpenQuotation(outletId: UUID | null): { data: Quotation | null } {
  const { data } = useLiveQuery(quotationsDao.openQuery());
  return {
    data: useMemo(() => {
      if (!outletId) return null;
      const open = quotationsDao
        .toDomain(data)
        .filter((quotation) => quotation.outletId === outletId)
        .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
      return open[0] ?? null;
    }, [data, outletId]),
  };
}

/**
 * Nama produk untuk baris slip.
 *
 * Dilanggan SEKALI di layar lalu dioperkan ke tiap baris — melanggannya di dalam baris
 * berarti satu `useLiveQuery` atas seluruh katalog untuk setiap produk yang dihitung.
 */
export function useProductNames(): Map<UUID, Product> {
  const { data } = useLiveQuery(catalogDao.productsQuery());
  return useMemo(
    () => new Map(catalogDao.toDomain(data).map((product) => [product.id, product])),
    [data],
  );
}

/**
 * Sisa muatan van per produk, kondisi `GOOD` — angka yang dibaca sales sebelum memutuskan
 * berapa banyak rak toko bisa diisi ulang setelah balance.
 *
 * `null` berarti BELUM DIKETAHUI, bukan nol, dan layar wajib membedakannya. Memajang "0 pcs"
 * pada perangkat yang belum menyalin saldonya melaporkan van kosong kepada sales yang
 * vannya penuh — keliru ke arah yang paling merugikan, sebab ia lalu tidak mengisi ulang
 * rak yang baru saja dikosongkannya.
 */
export function useVanStock(): Map<UUID, number> | null {
  const { data: tripRows } = useLiveQuery(tripsDao.activeTripQuery());
  const vanLocationId = useMemo(
    () => tripsDao.toTripDomain(tripRows)[0]?.vanLocationId || null,
    [tripRows],
  );

  /*
   * `deps: [vanLocationId]` WAJIB. `useLiveQuery` merakit langganannya SEKALI dari query
   * yang diterimanya, sementara trip baru termuat setelah render pertama — tanpa deps,
   * langganan menempel selamanya pada lokasi kosong dan SELURUH saldo tampil nol. Itu
   * pernah lolos ke perangkat; lihat catatan di `stockBalancesDao.balancesQuery`.
   */
  const { data: saldoRows } = useLiveQuery(
    stockBalancesDao.balancesQuery(vanLocationId ?? ""),
    [vanLocationId],
  );

  return useMemo(() => {
    if (!vanLocationId) return null;
    const peta = new Map<UUID, number>();
    for (const saldo of stockBalancesDao.toDomain(saldoRows)) {
      if (saldo.condition === "GOOD") peta.set(saldo.productId, saldo.qty);
    }
    return peta;
  }, [saldoRows, vanLocationId]);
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
 * <b>Kembar dengan hook senama di `features/slip`, dan itu bukan kelalaian.</b>
 * `features/*` dilarang saling impor (ditegakkan lint), sedangkan `shared/` dilarang
 * menyentuh `db/` -- jadi tak ada satu pun tempat sah yang bisa dipakai berdua. Duplikasi
 * yang disengaja lebih baik daripada memindahkan DAO ke lapisan yang tak boleh mengenalnya.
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
   * hitungan hari ini di atas dokumen kemarin. Penulisannya lebih buruk lagi — layar riwayat
   * yang ditinggalkan akan menimpa hitungan rak yang belum sempat dikirim dengan state kosongnya.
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

/** Hitungan balance yang SUDAH dikirim, dibaca dari entri antreannya. */
export interface BalanceTerkirim {
  returnItems: { productId: UUID; qtyGood: number; qtyObbf: number; qtySpoiled: number }[];
  notes: string | null;
  /** Slip yang ditutupnya — sumber qty & harga, jadi "laku" tak perlu ditebak. */
  quotation: Quotation | null;
  /**
   * Foto bukti perhitungan — URI lokal selagi mengantre, URL server sesudah tersinkron.
   *
   * Ikut sejak 25 Agu 2026: fotonya sudah diunggah dan sudah tersimpan di kedua sisi, tetapi
   * tak satu pun layar membacanya kembali — sehingga bukti yang sengaja diambil sales tak
   * pernah bisa dilihat lagi olehnya.
   */
  photoUrls: string[];
  belumTerkirim: boolean;
  macet: boolean;
}

/** Batas pencarian entri. Balance kunjungan yang sedang dibuka selalu jauh lebih baru. */
const UMUR_ENTRI_HARI = 30;

/**
 * Hitungan balance milik kunjungan ini yang SUDAH dikirim; `null` bila belum ada.
 *
 * <b>Kenapa dibaca dari OUTBOX, bukan dari tabel dokumen.</b> Balance stock tak punya tabel
 * cache di perangkat — slip punya (`quotations`), invoice punya (`invoices`), balance tidak.
 * Satu-satunya jejaknya di sini adalah payload entri antreannya, dan payload itu persis apa
 * yang dikirim sales.
 *
 * Tanpa ini, mengetuk pil "Balance stock" sesudah hitungannya terkirim mendarat di layar
 * "belum ada yang perlu dihitung" — sebab slipnya memang sudah ditandai diretur. Hitungan
 * yang baru saja dikirim tidak terlihat di mana pun, padahal itulah yang ingin diperiksa
 * ulang orang yang menekan pil tersebut.
 *
 * Slipnya tetap dicari lewat `quotationId` supaya qty dititipkan dan harganya ikut terbaca —
 * itu yang membuat "laku" bisa DIHITUNG, bukan ditebak. Slip yang sudah di-balance memang
 * sengaja TIDAK dihapus dari cache (`quotationsDao.markReturned`), justru untuk keperluan ini.
 */
export function useSubmittedBalance(activityId: string): BalanceTerkirim | null {
  const sejak = useMemo(
    () => new Date(Date.now() - UMUR_ENTRI_HARI * 24 * 60 * 60 * 1000).toISOString(),
    [],
  );
  // `deps: [sejak]` WAJIB — lihat catatan di `outboxDao.sinceQuery`.
  const { data: rows } = useLiveQuery(outboxDao.sinceQuery(sejak), [sejak]);

  const { data: cacheRows } = useLiveQuery(visitBalancesDao.allQuery());

  return useMemo(() => {
    /*
     * Cache SERVER lebih dulu. Dokumen yang sudah diakui kantor tak lagi bergantung pada
     * perangkat yang mencatatnya — itulah seluruh alasan muatan `/sync/pull` ini ditambahkan.
     * Antreannya hanya dibaca bila belum ada jawabannya di sana.
     */
    const dariServer = visitBalancesDao
      .toDomain(cacheRows)
      .find((doc) => doc.activityId === activityId);
    if (dariServer) {
      return {
        returnItems: dariServer.returnItems,
        notes: dariServer.notes,
        quotation: dariServer.quotationId ? quotationsDao.find(dariServer.quotationId) : null,
        photoUrls: dariServer.photoUrls,
        belumTerkirim: false,
        macet: false,
      };
    }

    const entri = outboxDao
      .toDomain(rows)
      .find((row) => row.entity === "BALANCE_STOCK" && bacaActivityId(row.payload) === activityId);
    if (!entri) return null;

    const payload = bacaPayload(entri.payload);
    if (!payload) return null;

    const quotationId = typeof payload.quotationId === "string" ? payload.quotationId : null;
    return {
      returnItems: bacaReturnItems(payload.returnItems),
      notes: typeof payload.notes === "string" ? payload.notes : null,
      quotation: quotationId ? quotationsDao.find(quotationId) : null,
      photoUrls: bacaFoto(payload.photoUrls),
      belumTerkirim: entri.status !== "synced",
      macet: entri.status === "needs_review",
    };
  }, [rows, cacheRows, activityId]);
}

/**
 * Pembacaan payload di bawah ini SENGAJA tak pernah melempar.
 *
 * Entri yang payload-nya rusak justru yang paling mungkin ingin diperiksa pemiliknya, dan
 * pembaca yang ikut melempar menjatuhkan layar tepat pada entri yang jadi alasan layar itu
 * dibuka — aturan yang sama dengan peringkas payload di tab Sinkron.
 */
/** Foto di payload entri; yang bukan teks dibuang tanpa suara — alasan sama `bacaPayload`. */
function bacaFoto(nilai: unknown): string[] {
  return Array.isArray(nilai) ? nilai.filter((item): item is string => typeof item === "string") : [];
}

function bacaPayload(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function bacaActivityId(raw: string): string | null {
  const payload = bacaPayload(raw);
  return typeof payload?.activityId === "string" ? payload.activityId : null;
}

function bacaReturnItems(nilai: unknown): BalanceTerkirim["returnItems"] {
  if (!Array.isArray(nilai)) return [];
  return nilai.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const baris = item as Record<string, unknown>;
    if (typeof baris.productId !== "string") return [];
    const angka = (kunci: string) => (typeof baris[kunci] === "number" ? baris[kunci] : 0);
    return [
      {
        productId: baris.productId,
        qtyGood: angka("qtyGood"),
        qtyObbf: angka("qtyObbf"),
        qtySpoiled: angka("qtySpoiled"),
      },
    ];
  });
}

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
