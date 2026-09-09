/** Skema boundary agregat `GET /api/sync/pull` (§15.1). Divalidasi penuh di mobile. */
import { z } from "zod";
import { rupiahSchema, uuidSchema } from "./common";

/**
 * Zona pembuatan dokumen (id IANA). Bentuknya sengaja sama dengan `domain.ts` alih-alih
 * mengekspornya dari sana: keabsahan id zona ditegakkan SERVER lewat `@ValidTimeZone`, jadi
 * skema boundary di sini hanya memastikan nilainya ADA — dan menariknya lintas berkas hanya
 * untuk satu `z.string().min(1)` menambah tautan tanpa menambah jaminan.
 */
const createdTzSchema = z.string().min(1);
import {
  invoiceSchema,
  outletSchema,
  priceCodeOptionSchema,
  productSchema,
  receivableSchema,
} from "./domain";

/**
 * Satu baris isi price code (§4.6) — bentuk yang dikirim `/sync/pull`.
 *
 * MENGGANTIKAN `outletProductPriceSchema`, yaitu harga yang sudah DIRATAKAN server per
 * (outlet, produk). Alasannya UKURAN: bentuk rata berukuran (jumlah outlet × jumlah
 * produk) — ribuan baris tiap sinkron, di jaringan lapangan yang justru paling tipis —
 * sedangkan daftar isi price code puluhan. Yang dikirim sekarang adalah ATURANNYA,
 * bukan hasil perkaliannya.
 *
 * Komentar lama di tempat ini berbunyi "memindahkan aturan fallback ke perangkat sales
 * berarti menaruh logika uang di tempat paling lambat diperbaiki". Aturannya kini MEMANG
 * dijalankan di perangkat — jadi kalimat itu diganti, bukan dibiarkan berlawanan dengan
 * kodenya. Yang membuat pemindahan itu bisa dipertanggungjawabkan adalah tempat
 * mendaratnya: `createPriceResolver` di `@anekasnack/calc`, satu fungsi ber-test yang
 * dipakai web dan mobile bersama. Yang tetap DILARANG adalah menyalin ketiga cabang
 * §4.6 ke layar mana pun — di sanalah aturan uang menyimpang tanpa gejala.
 *
 * Sengaja lebih ramping dari `priceCodeItemSchema` (§4.6) dan karena itu skemanya
 * TERSENDIRI: label untuk mata manusia (`priceCodeCode/Name`, `productSku/Name`) tidak
 * ikut — perangkat sudah meng-cache katalog produk, dan menuntut field yang backend
 * tidak kirim akan menjatuhkan SELURUH sinkron.
 */
export const syncPriceCodeItemSchema = z.object({
  priceCodeId: uuidSchema,
  productId: uuidSchema,
  /** Nol SAH (barang promo, `price >= 0` di V001); negatif dan desimal tidak. */
  price: rupiahSchema,
});

/**
 * Invoice versi `/sync/pull` — diturunkan dari `invoiceSchema` lewat `.pick()`, bukan
 * ditulis ulang, supaya aturan yang mahal (`createdTz` wajib, status tertutup, `dueDate`
 * nullable) tetap punya SATU sumber dan tidak bisa menyimpang diam-diam.
 *
 * Satu penyimpangan yang disengaja, dan itulah alasan ia tidak bisa sekadar menumpang
 * `invoiceSchema`: `paidAmount` & `outstandingAmount` WAJIB di sini, sedangkan di
 * `invoiceSchema` keduanya opsional (jalur web memang punya respons yang tidak
 * membawanya). Daftar ini adalah masukan alokasi pembayaran OFFLINE
 * (`allocateReceiptFifo`): invoice tanpa sisa tagihan membuat sales di depan pelanggan
 * tidak bisa menerima setoran sama sekali — kegagalan yang muncul di lapangan, jauh dari
 * tempat ia bisa diperbaiki. Lebih baik sinkronnya ditolak di boundary.
 *
 * `outletName` & `items` IKUT, mengikuti `InvoiceResponse` backend yang memang
 * membawanya. Sempat dibuang dengan alasan "perangkat sudah punya cache outlet dan
 * produk", dan itu keliru pada dua hal: struk yang dicetak ulang di lapangan harus
 * menyebut baris beserta harga SAAT invoice terbit — bukan harga hari ini hasil
 * pencocokan ke katalog — dan invoice atas outlet yang kemudian dihapus akan kehilangan
 * namanya sama sekali. Kolom `outlet_name` dan `items` di cache mobile memang sudah
 * disiapkan untuk itu.
 *
 * `outletId` tetap NULLISH mengikuti induknya. Walk-in memang wajib lunas (§10.1)
 * sehingga ia semestinya tak pernah muncul di daftar outstanding — tapi menolak baris
 * seperti itu berarti membuang SELURUH bundel sinkron demi satu baris yang cukup
 * diabaikan layar.
 */
export const syncInvoiceSchema = invoiceSchema.extend({
  paidAmount: rupiahSchema,
  outstandingAmount: rupiahSchema,
});

export const syncActiveTripSchema = z.object({
  id: uuidSchema,
  routeId: uuidSchema,
  outletsInRoute: z.array(uuidSchema),
});

/**
 * `receivables` memakai `receivableSchema` dari `domain.ts` APA ADANYA — bentuknya
 * memang sama persis, dan menyalinnya ke sini hanya melahirkan skema kedua yang
 * menyimpang saat status piutang bertambah.
 *
 * Saldo kredit outlet (`creditBalance`/`netReceivable`/`customerCreditBalances`)
 * DICABUT 14 Agu 2026 bersama V011 §3.9 dan tidak boleh kembali ke bundel ini: piutang
 * di perangkat akan menyusut sebesar uang yang tak punya jalan lahir.
 */
/**
 * Dokumen kunjungan trip berjalan (§15.1, 23 Agu 2026).
 *
 * <b>Kenapa muatan ini ada.</b> Aplikasi memajang riwayat PER KUNJUNGAN, dan sebelum ini
 * satu-satunya sumbernya adalah cache perangkat yang sedang dipakai — muatan sync lama hanya
 * membawa slip yang masih TERBUKA, sedangkan dokumen balance tak punya tabel cache sama
 * sekali. Riwayat karena itu hidup hanya di perangkat yang mencatatnya, dan hilang permanen
 * begitu sales ganti HP atau menghapus data lokal — termasuk saat dibutuhkan menjawab
 * sanggahan outlet atas tagihannya.
 */
export const syncVisitQuotationSchema = z.object({
  id: uuidSchema,
  /** Kosong pada slip yang lahir offline dan belum tersinkron — nomornya milik server. */
  docNo: z.string(),
  activityId: uuidSchema.nullish(),
  outletId: uuidSchema.nullish(),
  tripId: uuidSchema.nullish(),
  /**
   * Tagihan yang lahir dari slip ini; `null` pada konsinyasi yang belum di-balance
   * (26 Agu 2026).
   *
   * <b>Kenapa ia perlu ikut.</b> Pembayaran WALK-IN harus menemukan tagihan penjualan INI,
   * dan tagihan walk-in ber-`outletId` null — jadi tak ada sisi kedua yang bisa
   * mencocokkannya. Menebaknya dari "satu-satunya tagihan tanpa outlet yang masih bersisa"
   * akan salah begitu sales membuka penjualan van kedua sebelum yang pertama dibayar, dan
   * yang salah di situ adalah UANG yang menutup penjualan orang lain.
   *
   * Slip outlet membawanya juga — bukan pengecualian yang dibuat untuk walk-in — sebab
   * tautan slip→tagihan memang milik dokumennya, dan bentuk yang bercabang menurut jenis
   * kunjungan hanya melahirkan cabang yang lupa diisi.
   */
  invoiceId: uuidSchema.nullish(),
  status: z.string(),
  /**
   * Yang membedakan "masih tertinggal di toko" dari "sudah dihitung".
   *
   * Slip ber-`true` IKUT di muatan ini — berbeda dari muatan lama yang hanya membawa yang
   * terbuka. Tanpanya, baris balance di perangkat menyebut slip yang tak ada di sana.
   */
  isReturned: z.boolean(),
  subtotal: rupiahSchema,
  notes: z.string().nullish(),
  createdAt: z.string().nullish(),
  createdTz: createdTzSchema,
  items: z.array(
    z.object({
      productId: uuidSchema,
      qty: z.number().int(),
      unitPrice: rupiahSchema,
      subtotal: rupiahSchema,
    }),
  ),
  /** Foto bukti barang yang diserahkan (24 Agu 2026) — kosong bila memang tak ada. */
  photoUrls: z.array(z.string()),
});

export const syncVisitBalanceSchema = z.object({
  activityId: uuidSchema,
  /** `null` hanya dari data lama; penulis satu-satunya selalu mengisinya. */
  quotationId: uuidSchema.nullish(),
  notes: z.string().nullish(),
  createdAt: z.string().nullish(),
  /** DIWARISI kunjungannya — tabel returnya tak punya kolom zona sendiri. */
  createdTz: createdTzSchema,
  /**
   * Baris ber-qty `0/0/0` IKUT dan tidak boleh disaring: ia pernyataan "produk ini sudah
   * dihitung, ternyata laku habis" — berbeda dari produk yang tak pernah dihitung, dan
   * pembedaan itulah yang menopang aturan "yang tak dihitung ditagihkan penuh".
   */
  returnItems: z.array(
    z.object({
      productId: uuidSchema,
      qtyGood: z.number().int().nonnegative(),
      qtyObbf: z.number().int().nonnegative(),
      qtySpoiled: z.number().int().nonnegative(),
    }),
  ),
  /** Foto bukti perhitungan di rak (24 Agu 2026) — kosong bila memang tak ada. */
  photoUrls: z.array(z.string()),
});

/**
 * Kuitansi LAPANGAN trip berjalan (24 Agu 2026, bersama `POST /receipts`).
 *
 * <b>Kenapa ia ikut di muatan ini.</b> Alasannya sama dengan slip & balance, tapi taruhannya
 * lebih besar: yang hilang di sini adalah UANG. Tanpa muatan ini, "kunjungan itu sudah
 * dibayar berapa" hanya diketahui perangkat yang mencatatnya — dan sales yang tak melihat
 * pembayaran kemarin akan menagihnya lagi ke toko yang sudah membayar.
 *
 * <b>Kuitansi VOID IKUT.</b> Perangkat harus bisa BERHENTI mengaku sebuah tagihan sudah
 * dibayar begitu kantor membatalkan penerimaannya; yang batal disaring dari muatan
 * meninggalkan perangkat dengan keadaan lama, tanpa satu pun tanda bahwa keadaan itu sudah
 * dicabut. Layar yang memutuskan cara menampilkannya.
 */
export const syncVisitReceiptSchema = z.object({
  id: uuidSchema,
  /** Kosong pada kuitansi yang lahir offline — deret nomornya milik server. */
  docNo: z.string(),
  /** `null` pada kuitansi lewat menu pembayaran di luar kunjungan (J12). */
  activityId: uuidSchema.nullish(),
  outletId: uuidSchema.nullish(),
  tripId: uuidSchema.nullish(),
  totalAmount: rupiahSchema,
  cashAmount: rupiahSchema,
  transferAmount: rupiahSchema,
  transferRef: z.string().nullish(),
  notes: z.string().nullish(),
  receivedAt: z.string().nullish(),
  createdTz: createdTzSchema,
  /** `ACTIVE` atau `VOID` — teks, seperti status slip. */
  status: z.string(),
  /**
   * Ke mana uangnya pergi — DIKIRIM, bukan disimpulkan perangkat. Satu kuitansi bisa
   * menutup beberapa tagihan (FIFO tertua lebih dulu), dan perangkat yang membaginya
   * sendiri akan berselisih dengan catatan kantor pada dokumen yang justru dibacakan ke
   * pemilik toko.
   */
  allocations: z.array(
    z.object({
      invoiceId: uuidSchema,
      /**
       * Nomor tagihannya (25 Agu 2026) — `nullish` karena tagihan yang sudah tak ada tak
       * punya nomor untuk disebut, dan nomor karangan akan dibacakan sales ke pemilik toko
       * lalu tidak cocok dengan apa pun di kantor.
       *
       * Tanpa field ini riwayat pembayaran cuma bisa menulis "Tagihan belum bernomor" untuk
       * kuitansi yang justru SUDAH tersinkron: menebaknya dari cache tagihan mustahil, sebab
       * yang sudah LUNAS berhenti ikut `outstandingInvoices` — dan justru tagihan lunas itulah
       * yang paling sering muncul di riwayat.
       */
      invoiceDocNo: z.string().nullish(),
      allocatedAmount: rupiahSchema,
    }),
  ),
  evidenceUrls: z.array(z.string()),
});

/**
 * Barang gratis yang diserahkan pada trip berjalan (24 Agu 2026, bersama `POST /checkout`).
 *
 * <b>Kenapa ia ikut</b> padahal FOC tak bernilai uang bagi siapa pun: alasannya sama dengan
 * slip, balance, dan kuitansi — riwayat kunjungan di perangkat harus selamat dari ganti HP.
 * Yang hilang bila ia absen bukan angka melainkan JAWABAN: pemilik toko yang bertanya
 * "contoh yang kemarin itu berapa" tak bisa dijawab dari layar mana pun, dan pemberian kedua
 * atas hal yang sama tak punya penahan.
 *
 * <b>`totalValue` nilai INFORMASI, bukan pendapatan</b> (§8.4b, §14.1). Layar mobile memang
 * tidak memajangnya sama sekali (keputusan pemilik proyek); ia dikirim supaya pembaca lain
 * tak menghitungnya ulang dari harga katalog HARI INI — harga dasar berubah, dokumen yang
 * sudah terbit tidak.
 */
export const syncVisitFocSchema = z.object({
  id: uuidSchema,
  /** Kosong pada FOC yang lahir offline — deret nomornya milik server. */
  docNo: z.string(),
  /** `null` selama kunjungan walk-in implisit belum ada (Tahap 5). */
  activityId: uuidSchema.nullish(),
  /** `null` pada FOC walk-in — dipaksa CHECK `foc_walk_in_or_outlet`. */
  outletId: uuidSchema.nullish(),
  tripId: uuidSchema.nullish(),
  isWalkIn: z.boolean(),
  reason: z.string(),
  totalValue: rupiahSchema,
  notes: z.string().nullish(),
  givenAt: z.string().nullish(),
  createdTz: createdTzSchema,
  items: z.array(
    z.object({
      productId: uuidSchema,
      qty: z.number().int(),
      unitPrice: rupiahSchema,
      subtotal: rupiahSchema,
    }),
  ),
  photoUrls: z.array(z.string()),
});

/**
 * Tukar barang pada trip berjalan (29 Agu 2026, bersama `POST /swaps`).
 *
 * <b>Kenapa ia ikut</b> padahal swap tak menggeser satu rupiah pun: alasannya sama dengan
 * keempat dokumen di atas — riwayat kunjungan di perangkat harus selamat dari ganti HP. Yang
 * hilang bila ia absen bukan angka melainkan BUKTI: pemilik toko yang bertanya "yang rusak
 * minggu lalu jadi diganti tidak" hanya bisa dijawab dari perangkat yang kebetulan
 * mencatatnya, dan fotonya — satu-satunya bukti bahwa barang itu memang ada — ikut hilang.
 *
 * <b>Tak ada field keadaan.</b> Swap TUNTAS SEKETIKA: barangnya sudah dibayar, jadi begitu
 * ditukar ia milik outlet. Tidak ada "belum tuntas" yang bisa disaring perangkat, dan
 * menambahkan field yang selalu bernilai sama akan membuat pembaca berikutnya mengira ada
 * keadaan menggantung yang tak pernah ada.
 *
 * <b>Tanpa `docNo`.</b> Swap memang tak punya nomor dokumen — ia tak masuk deret mana pun
 * (§10.B). Yang menamainya di layar adalah slip asalnya, dan `quotationDocNo` itulah yang
 * DIBACAKAN sales kepada pemilik toko.
 */
export const syncVisitSwapSchema = z.object({
  id: uuidSchema,
  quotationId: uuidSchema,
  /** `null` bila slipnya sudah tak ada — nomor karangan tidak cocok dengan apa pun di kantor. */
  quotationDocNo: z.string().nullish(),
  activityId: uuidSchema.nullish(),
  outletId: uuidSchema.nullish(),
  tripId: uuidSchema.nullish(),
  notes: z.string().nullish(),
  createdAt: z.string().nullish(),
  createdTz: createdTzSchema,
  items: z.array(
    z.object({
      productId: uuidSchema,
      qty: z.number().int(),
      /** Kondisi barang yang MASUK van; yang keluar selalu `GOOD`. Teks, seperti status slip. */
      returnedCondition: z.string(),
    }),
  ),
  /** Selalu berisi minimal satu — foto wajib sejak endpointnya lahir. */
  photoUrls: z.array(z.string()),
});

export const syncVisitDocumentsSchema = z.object({
  quotations: z.array(syncVisitQuotationSchema),
  balances: z.array(syncVisitBalanceSchema),
  receipts: z.array(syncVisitReceiptSchema),
  foc: z.array(syncVisitFocSchema),
  /**
   * WAJIB ada, seperti keempat saudaranya — trip tanpa penukaran membawa larik KOSONG, bukan
   * menghilangkan field-nya. Field yang kadang ada kadang tidak menuntut setiap pembacanya
   * menangani dua bentuk, dan yang lupa menanganinya baru ketahuan pada trip yang paling sepi.
   */
  swaps: z.array(syncVisitSwapSchema),
});

/**
 * Provinsi di muatan sinkron — id dan NAMA saja.
 *
 * Sengaja lebih ramping dari `provinceSchema` (§4.8) dan karena itu skemanya TERSENDIRI,
 * pola yang sama dengan `syncPriceCodeItemSchema`: kode wilayah BPS tak dibaca satu pun
 * layar mobile, dan field yang dikirim tanpa ada yang membacanya hanya memperbesar paket
 * di jaringan lapangan.
 */
export const syncProvinceSchema = z.object({
  id: uuidSchema,
  name: z.string(),
});

export const syncPullSchema = z.object({
  syncedAt: z.string(),
  products: z.array(productSchema),
  /** `priceCodeId` tiap outlet = kunci masuk ke `priceCodeItems` (§4.6). */
  outletsAssigned: z.array(outletSchema),
  priceCodeItems: z.array(syncPriceCodeItemSchema),
  /**
   * Price code yang menghargai penjualan WALK-IN; `null` bila memang tak ada (26 Agu 2026).
   *
   * <b>Kenapa ia field akar dan bukan disimpulkan dari `priceCodeItems`.</b> Perangkat
   * meresolusi harga sendiri saat offline (`createPriceResolver` di `@anekasnack/calc`), dan
   * resolver itu bertanya memakai `priceCodeId`. Penanda price code walk-in di server adalah
   * KODE-nya, dan kode tidak ikut terkirim di sini — jadi tanpa field ini perangkat memegang
   * harganya tetapi tidak tahu yang mana miliknya, lalu menjual di van seharga harga dasar
   * persis ketika ia tak bisa bertanya.
   *
   * Isinya SELALU ikut di `priceCodeItems`, bahkan bila tak satu pun outlet sales ini
   * memakainya — kebalikan dari pagar (a) §15.1, dan itu disengaja: yang dikirim bukan
   * struktur harga golongan pelanggan yang tak dikunjunginya, melainkan harga yang memang
   * akan ia pakai sendiri hari itu.
   *
   * `null` bukan kegagalan: owner boleh menghapus atau menonaktifkan price code itu, dan
   * baik server maupun perangkat menjawabnya dengan `products.basePrice` (§4.6 aturan 3).
   */
  walkInPriceCodeId: uuidSchema.nullable(),
  /**
   * Seluruh provinsi aktif — isian WAJIB form outlet baru (UC-S-05, 2 Sep 2026).
   *
   * `provinceId` NOT NULL di master maupun di cache SQLite, sementara form itu dipakai
   * justru di daerah tanpa jaringan: kedai yang belum terdaftar ada di sana, bukan di kota.
   * Daftar yang hanya bisa diambil online membuat satu-satunya isian yang tak bisa ditebak
   * sales menjadi isian yang mengunci seluruh formnya.
   */
  provinces: z.array(syncProvinceSchema),
  /**
   * Golongan harga aktif beserta NAMANYA — pilihan opsional pada form outlet baru.
   *
   * Namanya sengaja bukan `priceCodes`: `priceCodeItems` di atas adalah daftar HARGA yang
   * sudah diratakan per (golongan, produk), yang ini daftar LABEL untuk dipilih orang. Dua
   * field bernama mirip di satu payload pasti tertukar suatu hari, dan yang tertukar di
   * sini adalah harga.
   */
  priceCodeOptions: z.array(priceCodeOptionSchema),
  activeTrip: syncActiveTripSchema.nullable(),
  outstandingInvoices: z.array(syncInvoiceSchema),
  receivables: z.array(receivableSchema),
  /**
   * Trip yang belum menyerahkan apa pun tetap membawa objeknya dengan dua larik kosong —
   * bukan absen. Field yang kadang ada kadang tidak menuntut setiap pembacanya menangani
   * dua bentuk, dan yang lupa menanganinya baru ketahuan pada trip yang paling sepi.
   */
  visitDocuments: syncVisitDocumentsSchema,
});

/** Bentuk hasil pull yang sudah tervalidasi — dipakai port sync di mobile. */
export type SyncPullData = z.infer<typeof syncPullSchema>;
