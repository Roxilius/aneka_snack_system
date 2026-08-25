import { balanceStockPayloadSchema } from "@anekasnack/contracts";
import type { Quotation } from "@anekasnack/types";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { enqueueMutation } from "./enqueue-mutation";
import { FieldMutationError } from "./record-expense";
import type { CreateQuotationDeps } from "./create-quotation";

/**
 * Balance stock (§9.1) — menutup satu slip: menghitung sisa di rak, mengembalikannya ke van,
 * dan (untuk konsinyasi) menerbitkan tagihan atas yang laku.
 *
 * <b>Ia satu-satunya mutasi lapangan yang bisa MENAGIH ORANG SALAH ANGKA tanpa terlihat
 * rusak.</b> Yang tak dihitung dianggap laku, jadi satu produk yang terlewat menagih outlet
 * penuh untuk barang yang masih ada di raknya. Karena itu dua pagar berdiri di sini, dan
 * keduanya juga ada di server — bukan sebagai duplikasi, melainkan supaya penolakannya
 * terjadi selagi sales masih berdiri di depan rak yang baru saja dihitungnya:
 *
 * 1. <b>setiap produk slip WAJIB punya barisnya</b>, walau nol;
 * 2. <b>retur tidak boleh melebihi isi slip</b> — kelebihannya berasal dari barang yang
 *    sudah tertagih, dan jalannya menu Swap, bukan pengurangan tagihan.
 */

export type BalanceStockDeps = CreateQuotationDeps;

export interface BalanceStockInput {
  activityId: string;
  quotationId: string;
  returnItems: {
    productId: string;
    qtyGood: number;
    qtyObbf: number;
    qtySpoiled: number;
  }[];
  notes?: string | null;
  /**
   * Foto bukti perhitungan — OPSIONAL (24 Agu 2026). Berisi URI berkas LOKAL; mesin sinkron
   * yang menukarnya dengan URL hasil presign (§17.3).
   */
  photoUris?: string[];
}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  activityId: "Kunjungan",
  quotationId: "Slip yang dihitung",
  returnItems: "Barang yang dikembalikan",
  "returnItems.qtyGood": "Jumlah bagus",
  "returnItems.qtyObbf": "Jumlah mendekati kedaluwarsa",
  "returnItems.qtySpoiled": "Jumlah rusak",
};

export function balanceStock(deps: BalanceStockDeps, input: BalanceStockInput): Quotation {
  const { outbox, cache, clock, id, trip, stock } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — balance tidak bisa dicatat.");
  }
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError("Trip belum berangkat; balance belum bisa dikerjakan.");
  }

  const quotation = cache.findQuotation(input.quotationId);
  if (!quotation) {
    throw new FieldMutationError("Slip tidak ditemukan di perangkat ini.");
  }
  if (quotation.isReturned) {
    throw new FieldMutationError(`Slip ${quotation.docNo} sudah pernah di-balance.`);
  }

  const perProduk = new Map(
    (quotation.items ?? []).map((item) => [item.productId, item.qty] as const),
  );

  for (const [productId, qty] of perProduk) {
    const baris = input.returnItems.find((item) => item.productId === productId);
    if (!baris) {
      // Sama dengan aturan opname gudang: isian kosong BUKAN nol. Yang benar-benar habis
      // diketik 0 — pernyataan, bukan kelalaian.
      throw new FieldMutationError(
        "Masih ada barang di slip ini yang belum dihitung. Isi 0 bila memang habis.",
      );
    }
    const kembali = baris.qtyGood + baris.qtyObbf + baris.qtySpoiled;
    if (kembali > qty) {
      throw new FieldMutationError(
        `Slip ini berisi ${qty} pcs, tetapi dikembalikan ${kembali} pcs. Kelebihannya dicatat lewat menu Swap.`,
      );
    }
  }

  const asing = input.returnItems.filter((item) => !perProduk.has(item.productId));
  if (asing.length > 0) {
    throw new FieldMutationError("Ada barang yang tidak tercatat di slip ini.");
  }

  /*
   * Id invoice dibuat SEKARANG, walau slip direct sale tak akan memakainya — pola yang sama
   * dengan `create-quotation`. Yang menentukan bukan apakah invoicenya jadi terbit,
   * melainkan apakah kuitansi bisa menunjuknya bila ternyata terbit; menyiapkannya di sini
   * jauh lebih murah daripada mengubah bentuk payload kelak.
   */
  const invoiceId = id.uuid();
  const payload = {
    activityId: input.activityId,
    quotationId: input.quotationId,
    invoiceId,
    returnItems: input.returnItems,
    notes: input.notes ?? null,
    photoUrls: input.photoUris ?? [],
  };

  const parsed = balanceStockPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data balance tidak sah."),
    );
  }

  enqueueMutation(
    { outbox, clock, id },
    {
      entity: "BALANCE_STOCK",
      endpoint: "/api/balance-stock",
      method: "POST",
      payload: parsed.data,
      /*
       * WAJIB diisi walau balance tanpa foto: `photoTripId` yang menentukan di bawah key mana
       * fotonya diunggah, dan server menolak URL yang segmen tripnya tak cocok (§17.2). Entri
       * tanpa foto melewatinya tanpa biaya apa pun.
       */
      photoTripId: current.id,
    },
  );

  /*
   * Slipnya ditandai sudah diretur SEKARANG, tidak menunggu server. Menu Balance stock
   * membaca daftar slip terbuka untuk memutuskan apakah ia muncul; membiarkan slipnya
   * terbuka berarti sales ditawari menghitung ulang rak yang baru saja selesai dihitungnya
   * — dan hitungan kedua akan mengantre sebagai dokumen kedua.
   *
   * DITANDAI, bukan dibuang: barisnya adalah satu-satunya salinan lokal dokumen yang
   * riwayat kunjungan tunjuk, dan slip konsinyasi lazimnya lahir di trip SEBELUMNYA
   * sehingga tak ada penyegaran yang membawanya kembali.
   */
  cache.markQuotationReturned(input.quotationId);

  /*
   * Barang yang PULANG masuk kembali ke saldo van lokal, per kondisinya masing-masing.
   *
   * Yang laku TIDAK ikut: ia sudah berpindah ke pembeli, dan menambahkannya kembali berarti
   * slip berikutnya menawarkan barang yang sudah dibayar orang lain.
   *
   * Turun kelas TIDAK disamakan (J15): barang yang berangkat `GOOD` lalu pulang rusak masuk
   * van sebagai `SPOILED`. Menjumlahkan ketiganya ke `GOOD` mengembalikan barang tak layak
   * jual ke stok jualan — dan pagar slip berikutnya justru akan MELOLOSKANNYA.
   */
  stock.applyDelta(
    current.vanLocationId,
    input.returnItems.flatMap((item) => [
      { productId: item.productId, condition: "GOOD" as const, delta: item.qtyGood },
      { productId: item.productId, condition: "OBBF" as const, delta: item.qtyObbf },
      { productId: item.productId, condition: "SPOILED" as const, delta: item.qtySpoiled },
    ]),
  );

  /*
   * Tagihan atas qty yang LAKU terbit sekarang juga, di perangkat (22 Agu 2026).
   *
   * Sebelumnya ia menunggu jawaban server, dan itu lubang yang nyata: outlet membayar di
   * tempat, kuitansi atasnya menunjuk id invoice, dan sales bisa seharian tanpa sinyal.
   * Tagihan yang baru lahir saat sinkron berarti uang yang sudah diterima hari ini tidak
   * punya dokumen sampai besok.
   *
   * Tiga hal yang sengaja TIDAK dikarang di sini, dan layar wajib mengatakannya apa adanya:
   * `docNo` (deret berurut milik server), `dueDate` (dihitung server dari termin outlet),
   * dan pembulatan apa pun — nilainya memakai harga SLIP, sumber yang sama yang dipakai
   * server, sehingga angka di perangkat dan di kantor mustahil berselisih.
   *
   * Hanya untuk slip KONSINYASI. Direct sale sudah menerbitkan invoicenya saat slip dibuat,
   * dan balance atasnya cuma mencatat kembalinya barang (§9.1.2) — menerbitkan yang kedua
   * akan menagih outlet dua kali untuk barang yang sama.
   */
  if (quotation.status === "PENDING") {
    const sold = (quotation.items ?? []).map((item) => {
      const baris = input.returnItems.find((row) => row.productId === item.productId);
      const kembali = baris ? baris.qtyGood + baris.qtyObbf + baris.qtySpoiled : 0;
      const qty = Math.max(0, item.qty - kembali);
      return { productId: item.productId, qty, unitPrice: item.unitPrice, subtotal: qty * item.unitPrice };
    });
    const laku = sold.filter((line) => line.qty > 0);
    const total = laku.reduce((jumlah, line) => jumlah + line.subtotal, 0);

    /*
     * Seluruh titipan pulang = TIDAK ada invoice, aturan yang sama dengan server. Tagihan
     * bernilai nol bukan tagihan; ia baris kosong yang akan menghantui daftar piutang.
     */
    if (total > 0) {
      cache.insertPendingInvoice({
        id: invoiceId,
        docNo: "",
        tripId: current.id,
        outletId: quotation.outletId,
        outletName: null,
        totalAmount: total,
        paidAmount: 0,
        outstandingAmount: total,
        status: "UNPAID",
        issuedAt: clock.now().toISOString(),
        dueDate: null,
        items: laku,
        createdTz: quotation.createdTz,
      });
    }
  }

  return { ...quotation, isReturned: true, status: "SUCCESS" };
}
