import { swapPayloadSchema } from "@anekasnack/contracts";
import type { StockCondition, Swap } from "@anekasnack/types";
import { kunciStok } from "../ports";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { enqueueMutation } from "./enqueue-mutation";
import { FieldMutationError } from "./record-expense";
import type { CreateQuotationDeps } from "./create-quotation";

/**
 * Tukar barang (§11.5) — langkah ke-3 kunjungan, opsional.
 *
 * <b>Ia memenuhi ketiga kriteria usecase (conventions §4.6)</b>: ia menggerakkan STOK ke DUA
 * arah sekaligus, tak bisa dibatalkan dari lapangan begitu terkirim, dan jalurnya melewati
 * antrean offline.
 *
 * <b>Yang ditukar adalah barang yang UANGNYA SUDAH MASUK.</b> Dua sumbernya: retur penjualan
 * langsung, dan kelebihan retur konsinyasi yang ditolak balance stock (J16) karena
 * mengurangi tagihan atas uang yang sudah diterima. Karena itu tak ada satu pun angka rupiah
 * di sini — swap tidak menyentuh tagihan apa pun.
 *
 * <b>Empat pagar berdiri di sini, bukan hanya di server.</b> Begitu entri masuk antrean,
 * satu-satunya yang menemukan cacatnya adalah server — lima percobaan kemudian, saat sales
 * sudah jauh dari toko yang barangnya sudah terlanjur ditukar:
 *
 * 1. trip berjalan, dan kunjungannya masih terbuka serta punya outlet;
 * 2. slipnya milik outlet ini, dan produknya benar-benar ada di slip itu;
 * 3. foto WAJIB — server menolaknya `SWAP_PHOTO_REQUIRED`;
 * 4. <b>stok van cukup</b> untuk setiap barang pengganti.
 *
 * <b>QTY tidak dibatasi</b>, dan itu keputusan pemilik proyek (29 Agu 2026): berapa banyak
 * barang tertagih yang masih berdiri di rak hanya diketahui orang yang sedang berdiri di
 * depannya. Yang MASIH bisa dijaga adalah asal-usulnya — produknya harus ada di slip yang
 * ditunjuk.
 */

/** Rakitan yang sama dengan mutasi lapangan lain — swap tak menuntut port baru. */
export type SwapDeps = CreateQuotationDeps;

export interface SwapInput {
  activityId: string;
  outletId: string;
  /** Slip asal barangnya; boleh slip yang SUDAH ditutup — justru itu yang paling lazim. */
  quotationId: string;
  items: { productId: string; qty: number; returnedCondition: StockCondition }[];
  notes?: string | null;
  /** URI berkas LOKAL; mesin sinkron yang menukarnya dengan URL hasil presign (§17.3). */
  photoUris?: string[];
}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  activityId: "Kunjungan",
  quotationId: "Slip asal barang",
  items: "Barang yang ditukar",
  "items.qty": "Jumlah yang ditukar",
  "items.returnedCondition": "Kondisi barang yang dikembalikan",
  photoUrls: "Foto bukti barang yang ditukar",
  createdTz: "Zona waktu perangkat",
};

export function swap(deps: SwapDeps, input: SwapInput): Swap {
  const { outbox, cache, trip, clock, id, stock } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — tukar barang tidak bisa dicatat.");
  }
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError("Trip belum berangkat; tukar barang belum bisa dikerjakan.");
  }

  const visit = cache.findActivity(input.activityId);
  if (!visit) {
    throw new FieldMutationError("Kunjungan tidak ditemukan di perangkat ini.");
  }
  if (visit.outletId !== input.outletId) {
    throw new FieldMutationError("Kunjungan ini bukan milik outlet yang disebut.");
  }
  if (visit.status !== "STARTED" || visit.serviceType !== "NORMAL") {
    throw new FieldMutationError("Kunjungan ini sudah ditutup.");
  }
  /*
   * Penjualan WALK-IN tak punya rak siapa pun: pembeli perorangan membawa pulang barangnya
   * saat itu juga, dan tumpukan yang bisa ditukar tak pernah ada di sana.
   */
  if (visit.kind === "WALK_IN") {
    throw new FieldMutationError("Penjualan di van tidak punya barang di rak untuk ditukar.");
  }

  const quotation = cache.findQuotation(input.quotationId);
  if (!quotation) {
    throw new FieldMutationError("Slip tidak ditemukan di perangkat ini.");
  }
  if (quotation.outletId !== input.outletId) {
    throw new FieldMutationError("Slip ini milik outlet lain.");
  }

  const items = input.items.filter((item) => item.qty > 0);
  if (items.length === 0) {
    throw new FieldMutationError("Belum ada barang yang ditukar. Isi jumlahnya lebih dulu.");
  }

  const photoUrls = input.photoUris ?? [];
  /*
   * Foto WAJIB — pagar yang sama dengan server (`SWAP_PHOTO_REQUIRED`), tetapi ditegakkan
   * SELAGI sales masih berdiri di depan barangnya. Swap tak menggerakkan uang sama sekali,
   * jadi tak ada satu pun angka yang bisa membantahnya kelak.
   */
  if (photoUrls.length === 0) {
    throw new FieldMutationError("Foto barang yang ditukar belum diambil.");
  }

  /*
   * Produk yang ditukar WAJIB ada di slip yang ditunjuk (K7). Yang tidak ada di sana tak
   * mungkin berasal dari slip itu, dan menerimanya berarti memasukkan barang ke van tanpa
   * dokumen yang menerangkan dari mana asalnya.
   */
  const diSlip = new Set((quotation.items ?? []).map((item) => item.productId));
  const asing = items.filter((item) => !diSlip.has(item.productId));
  if (asing.length > 0) {
    throw new FieldMutationError(
      `Ada barang yang tidak tercatat di slip ${quotation.docNo || "ini"}. Pilih slip yang benar, atau buang barisnya.`,
    );
  }

  /*
   * Stok van diperiksa per (produk, kondisi) — barang PENGGANTI selalu `GOOD` (J14): yang
   * OBBF atau rusak tidak diserahkan sebagai pengganti barang rusak.
   *
   * Potretnya bisa BASI, dan itu diterima sadar: ia menolak yang JELAS salah, bukan menjamin
   * yang lolos pasti diterima. Otoritasnya tetap server (`STOCK_INSUFFICIENT`).
   */
  const vanQty = stock.qtyByProductCondition(current.vanLocationId);
  const perProduk = new Map<string, number>();
  for (const item of items) {
    perProduk.set(item.productId, (perProduk.get(item.productId) ?? 0) + item.qty);
  }
  for (const [productId, qty] of perProduk) {
    const tersedia = vanQty[kunciStok(productId, "GOOD")] ?? 0;
    if (qty > tersedia) {
      throw new FieldMutationError(
        `Stok van tidak cukup untuk barang penggantinya (diminta ${qty}, tersedia ${tersedia}).`,
      );
    }
  }

  const swapId = id.uuid();
  const createdTz = clock.timeZone();
  const createdAt = clock.now().toISOString();

  const payload = {
    id: swapId,
    activityId: input.activityId,
    quotationId: input.quotationId,
    notes: input.notes ?? null,
    items,
    photoUrls,
    createdTz,
  };

  const parsed = swapPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data tukar barang tidak sah."),
    );
  }

  enqueueMutation(
    { outbox, clock, id },
    {
      entity: "SWAP",
      endpoint: "/api/swaps",
      method: "POST",
      payload: parsed.data,
      photoTripId: current.id,
    },
  );

  const doc: Swap = {
    id: swapId,
    quotationId: input.quotationId,
    /*
     * Nomor slipnya DISALIN dari cache, bukan dikarang: ia sudah dipegang perangkat, dan
     * itulah yang dibacakan sales kepada pemilik toko. Swap sendiri memang tak bernomor
     * (§10.B) — tak ada `docNo` yang perlu dikosongkan di sini.
     */
    quotationDocNo: quotation.docNo || null,
    activityId: input.activityId,
    outletId: input.outletId,
    tripId: current.id,
    notes: payload.notes,
    createdAt,
    createdTz,
    items,
    photoUrls,
  };
  cache.insertPendingSwap(doc);

  /*
   * Saldo van bergeser SEKARANG, ke DUA arah: barang lama masuk dengan kondisi returnya,
   * barang baru keluar sebagai `GOOD`.
   *
   * Melipatnya jadi satu angka bersih akan menghasilkan nol pada kasus yang paling lazim —
   * tukar `GOOD` dengan `GOOD` — dan van yang menerima barang rusak lalu menyerahkan barang
   * bagus akan tampak tidak bergerak sama sekali. Kondisinya TIDAK disamakan: barang rusak
   * yang masuk sebagai `GOOD` akan ditawarkan ulang oleh slip berikutnya.
   */
  stock.applyDelta(
    current.vanLocationId,
    items.flatMap((item) => [
      { productId: item.productId, condition: item.returnedCondition, delta: item.qty },
      { productId: item.productId, condition: "GOOD" as const, delta: -item.qty },
    ]),
  );

  return doc;
}
