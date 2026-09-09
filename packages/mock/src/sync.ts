/** Bundle agregat `/sync/pull` mock (§15.1) — dirakit dari fixtures BASE. */
import type { SyncInvoice, SyncPullResponse } from "@anekasnack/types";
import { IDS } from "./ids";
import {
  mockOutlets,
  mockPriceCodes,
  mockProducts,
  mockProvinces,
  mockSyncPriceCodeItems,
} from "./master";
import { mockOutstandingInvoices, mockReceivables } from "./sales";

const outletsAssigned = mockOutlets.filter((o) => o.status === "ACTIVE");

/**
 * `outletName` & `items` dibuang, bukan dibiarkan ikut: jalur `/sync/pull` memang tidak
 * mengirimnya (perangkat sudah meng-cache outlet dan produk). Fixture yang membawanya
 * akan membuat mode mock memajang nama yang mustahil ada di mode backend nyata — beda
 * perilaku yang baru ketahuan saat env diisi.
 */
const toSyncInvoice = ({
  outletName: _outletName,
  items: _items,
  ...invoice
}: (typeof mockOutstandingInvoices)[number]): SyncInvoice => invoice;

export const mockSyncPull: SyncPullResponse = {
  syncedAt: "2026-05-27T08:00:00",
  products: mockProducts,
  outletsAssigned,
  /**
   * SELURUH isi price code ikut, tidak disaring per outlet — berbeda dari bentuk rata
   * lama yang memang harus disaring. Yang dikirim sekarang adalah ATURAN harga (§4.6),
   * dan perangkat memilih baris yang relevan lewat `Outlet.priceCodeId` saat menghitung
   * harga efektif (`createPriceResolver`). Menyaringnya di sini justru berbahaya: outlet
   * yang berpindah price code sesudah sinkron akan kehilangan seluruh harganya.
   */
  priceCodeItems: mockSyncPriceCodeItems,
  /**
   * Provinsi & golongan harga — bahan form outlet baru (UC-S-05, 2 Sep 2026).
   *
   * Keduanya diturunkan dari fixture master yang sudah ada, bukan diketik ulang: dua
   * daftar provinsi yang menyimpang membuat mode mock memajang nama yang mustahil ada di
   * mode backend nyata — beda perilaku yang baru ketahuan saat env diisi.
   */
  provinces: mockProvinces.map(({ id, name }) => ({ id, name })),
  priceCodeOptions: mockPriceCodes
    .filter((pc) => pc.isActive)
    .map(({ id, code, name }) => ({ id, code, name })),
  /**
   * `null` — mode mock tidak punya price code walk-in, dan itu jawaban yang SAH: server pun
   * membalas null bila owner menghapus atau menonaktifkannya, dan perangkat menerjemahkannya
   * sebagai "pakai harga dasar". Mengarang idnya di sini akan memajang harga van yang
   * mustahil ada di mode backend nyata.
   */
  walkInPriceCodeId: null,
  activeTrip: {
    id: IDS.tripAceh,
    routeId: IDS.routeAceh,
    outletsInRoute: [IDS.outletSumber, IDS.outletMaju],
  },
  outstandingInvoices: mockOutstandingInvoices.map(toSyncInvoice),
  receivables: mockReceivables,
  /*
   * Larik-larik kosong, bukan data contoh. Fixture mock ada untuk menjalankan layar tanpa
   * backend, dan riwayat kunjungan memang lahir dari dokumen yang dicatat sales sendiri —
   * mengarang isinya di sini akan memajang kunjungan yang tak pernah terjadi, lalu menghilang
   * begitu env terisi. Objeknya tetap ADA sebab bentuknya wajib (§15.1).
   *
   * `foc` sempat TERTINGGAL saat larik itu ditambahkan ke kontrak (24 Agu 2026), dan
   * `mock/sync.test.ts` merah sejak itu — bukti bahwa test yang menguji fixture terhadap
   * skemanya memang bekerja. Hal yang sama terjadi lagi pada `swaps` (29 Agu 2026), dan
   * ketahuan pada menit yang sama. Kelimanya sekarang lengkap.
   */
  visitDocuments: { quotations: [], balances: [], receipts: [], foc: [], swaps: [] },
};
