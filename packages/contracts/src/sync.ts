/** Skema boundary agregat `GET /api/sync/pull` (§15.1). Divalidasi penuh di mobile. */
import { z } from "zod";
import { rupiahSchema, uuidSchema } from "./common";
import { invoiceSchema, outletSchema, productSchema, receivableSchema } from "./domain";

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
export const syncPullSchema = z.object({
  syncedAt: z.string(),
  products: z.array(productSchema),
  /** `priceCodeId` tiap outlet = kunci masuk ke `priceCodeItems` (§4.6). */
  outletsAssigned: z.array(outletSchema),
  priceCodeItems: z.array(syncPriceCodeItemSchema),
  activeTrip: syncActiveTripSchema.nullable(),
  outstandingInvoices: z.array(syncInvoiceSchema),
  receivables: z.array(receivableSchema),
});

/** Bentuk hasil pull yang sudah tervalidasi — dipakai port sync di mobile. */
export type SyncPullData = z.infer<typeof syncPullSchema>;
