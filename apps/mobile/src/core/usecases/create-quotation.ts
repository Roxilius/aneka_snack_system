import { createQuotationPayloadSchema } from "@anekasnack/contracts";
import type { Quotation } from "@anekasnack/types";
import { kunciStok } from "../ports";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { enqueueMutation } from "./enqueue-mutation";
import { FieldMutationError } from "./record-expense";
import type { CreateTitipDeps } from "./create-titip";

/**
 * Stock in slip (§8.1) — mengeluarkan barang dari van ke sebuah toko.
 *
 * Memenuhi ketiga kriteria usecase (conventions §4.6) tanpa perdebatan: ia menggerakkan
 * STOK, menerbitkan TAGIHAN, dan tidak reversibel dari lapangan — pembatalannya hanya lewat
 * cancel activity, wewenang yang berbeda.
 *
 * <b>Tiga pagar berdiri di sini, bukan hanya di server.</b> Begitu entri masuk antrean,
 * satu-satunya yang menemukan cacatnya adalah server — lima percobaan kemudian, saat sales
 * sudah di outlet berikutnya:
 *
 * 1. trip berjalan;
 * 2. <b>tidak ada slip terbuka</b> di outlet itu (J10) — server menolaknya 422, dan
 *    penolakan yang datang belakangan tak bisa diperbaiki dari mana pun;
 * 3. <b>van benar-benar punya barangnya</b> — potret saldo boleh basi, jadi ini menolak yang
 *    JELAS salah, bukan menjamin yang lolos pasti diterima.
 *
 * <b>Melayani penjualan WALK-IN juga</b> (26 Agu 2026), dan yang menandainya adalah
 * `outletId` yang KOSONG — bukan bendera tersendiri. Tiga bedanya: pagar (2) diganti pagar
 * "wajib langsung ditagihkan", identitas pembeli ikut di payload, dan barangnya keluar dari
 * ledger alih-alih pindah ke rak sebuah toko. Harga tetap diresolusi LAYAR (lewat price code
 * walk-in) lalu dicocokkan server, aturan yang sama dengan slip outlet.
 */

/**
 * Rakitan yang sama dengan mutasi lapangan lain — slip tidak menuntut port baru: kedua
 * pembacaan yang dibutuhkannya (slip terbuka, saldo van) sudah ada di `FieldDocsCachePort`
 * dan `StockSnapshotPort`.
 */
export type CreateQuotationDeps = CreateTitipDeps;

export interface CreateQuotationInput {
  activityId: string;
  /**
   * `null` = penjualan WALK-IN. Barangnya keluar dari ledger, bukan pindah ke rak siapa pun,
   * dan tagihannya wajib terbit seketika — lihat pagar di bawah.
   */
  outletId: string | null;
  /** Harga per baris SUDAH diresolusi layar lewat `@anekasnack/calc`. */
  items: { productId: string; qty: number; unitPrice: number }[];
  /** `true` = direct sale (invoice langsung); `false` = konsinyasi. */
  confirmWithInvoice: boolean;
  /**
   * Identitas pembeli — hanya berarti pada WALK-IN, tempat ia satu-satunya identitas yang
   * dipunyai dokumen. Pada slip outlet server mengabaikannya: yang tersimpan adalah potret
   * nama toko dari master.
   */
  customerName?: string | null;
  customerPhone?: string | null;
  notes?: string | null;
  /**
   * Foto bukti barang yang diserahkan — OPSIONAL (24 Agu 2026). Berisi URI berkas LOKAL;
   * mesin sinkron yang menukarnya dengan URL hasil presign (§17.3).
   */
  photoUris?: string[];
}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  id: "Slip",
  activityId: "Kunjungan",
  outletId: "Outlet",
  tripId: "Trip berjalan",
  items: "Barang yang diserahkan",
  "items.qty": "Jumlah barang",
  "items.unitPrice": "Harga satuan",
};

export function createQuotation(
  deps: CreateQuotationDeps,
  input: CreateQuotationInput,
): Quotation {
  const { outbox, cache, trip, clock, id, stock } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — slip tidak bisa diterbitkan.");
  }
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError(
      "Trip belum berangkat; slip hanya bisa dibuat setelah van dimuat.",
    );
  }

  /*
   * Invarian "satu slip terbuka per outlet" (J10) berlingkup OUTLET, jadi ia tak punya
   * subjek pada walk-in: setiap penjualan di van berdiri sendiri dan tuntas di kunjungan
   * yang sama. Menanyakannya dengan `outletId` null akan mencocokkan ke slip walk-in mana
   * pun — dan menolak penjualan kedua hari itu tanpa sebab.
   */
  if (input.outletId) {
    const open = cache.findOpenQuotation(input.outletId);
    if (open) {
      throw new FieldMutationError(
        `Selesaikan balance stock ${open.docNo} dulu — satu outlet hanya boleh punya satu slip terbuka.`,
      );
    }
  } else if (!input.confirmWithInvoice) {
    /*
     * Walk-in WAJIB langsung ditagihkan. Konsinyasi berarti barang ditinggal untuk dihitung
     * pada kunjungan berikutnya kepada orang yang tidak akan dikunjungi lagi — barangnya
     * keluar van menuju ketiadaan tanpa satu pun dokumen yang kelak menagihnya. Server
     * menolaknya juga (`WALK_IN_REQUIRES_INVOICE`), tetapi penolakan yang datang lima
     * percobaan kemudian tiba setelah barangnya diserahkan dan pembelinya pergi.
     */
    throw new FieldMutationError(
      "Penjualan di van wajib langsung ditagihkan — barang tidak bisa dititipkan kepada pembeli perorangan.",
    );
  }

  if (input.items.length === 0) {
    throw new FieldMutationError("Belum ada barang yang dipilih.");
  }

  /*
   * Saldo van diperiksa per (produk, GOOD): slip memang hanya mengeluarkan barang layak
   * jual (J14). Angkanya potret sinkron terakhir dan boleh basi — otoritasnya tetap server
   * (`STOCK_INSUFFICIENT`) — tetapi menolak di sini berarti sales tahu SEKARANG, selagi ia
   * masih bisa mengurangi jumlahnya di depan pemilik toko.
   */
  const saldo = stock.qtyByProductCondition(current.vanLocationId);
  for (const item of input.items) {
    const tersedia = saldo[kunciStok(item.productId, "GOOD")] ?? 0;
    if (item.qty > tersedia) {
      throw new FieldMutationError(
        `Muatan van tinggal ${tersedia} pcs untuk salah satu produk, diminta ${item.qty}.`,
      );
    }
  }

  const quotationId = id.uuid();
  const payload = {
    id: quotationId,
    // Id invoice ikut dibuat SEKARANG walau konsinyasi tak memakainya: yang menentukan
    // adalah apakah kuitansi bisa menunjuknya nanti, dan menyiapkannya di sini jauh lebih
    // murah daripada mengubah bentuk payload di dua tempat kelak.
    invoiceId: id.uuid(),
    activityId: input.activityId,
    outletId: input.outletId,
    tripId: current.id,
    items: input.items,
    confirmWithInvoice: input.confirmWithInvoice,
    customerName: input.customerName ?? null,
    customerPhone: input.customerPhone ?? null,
    notes: input.notes ?? null,
    photoUrls: input.photoUris ?? [],
    createdTz: clock.timeZone(),
  };

  const parsed = createQuotationPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data slip tidak sah."),
    );
  }

  enqueueMutation(
    { outbox, clock, id },
    {
      entity: "QUOTATION",
      endpoint: "/api/quotations",
      method: "POST",
      payload: parsed.data,
      /*
       * WAJIB diisi walau slip tanpa foto: `photoTripId` yang menentukan di bawah key mana
       * fotonya diunggah, dan server menolak URL yang segmen tripnya tak cocok (§17.2).
       * Entri tanpa foto melewatinya tanpa biaya apa pun.
       */
      photoTripId: current.id,
    },
  );

  /*
   * Saldo van lokal berkurang SEKARANG, tidak menunggu server.
   *
   * Tanpa ini pagar di atas menilai kunjungan kedua memakai potret sebelum kunjungan
   * pertama: barang yang sudah diserahkan masih terhitung ada, dan slip berikutnya lolos
   * membawa barang yang tak lagi di van. Itu bukan sekadar angka yang meleset — pagarnya
   * memang ada untuk mencegah dokumen yang pasti ditolak server, dan penolakan itu baru
   * datang lima percobaan kemudian, jauh dari outlet yang menerimanya.
   *
   * Kondisinya selalu `GOOD`: slip hanya mengeluarkan barang layak jual (J14), sama dengan
   * asumsi pagarnya.
   */
  stock.applyDelta(
    current.vanLocationId,
    input.items.map((item) => ({
      productId: item.productId,
      condition: "GOOD" as const,
      delta: -item.qty,
    })),
  );

  const subtotal = input.items.reduce((total, item) => total + item.qty * item.unitPrice, 0);
  const quotation: Quotation = {
    id: quotationId,
    // Nomor dokumen milik SERVER (`DocumentNumberClient`), jadi baris optimistic tak
    // mengarangnya. Kosong terbaca jelas sebagai "belum bernomor"; nomor karangan akan
    // terbaca sebagai dokumen yang sudah terbit.
    docNo: "",
    activityId: input.activityId,
    outletId: input.outletId,
    tripId: current.id,
    status: input.confirmWithInvoice ? "SUCCESS" : "PENDING",
    /*
     * Walk-in lahir SUDAH ber-`isReturned = true`, mencerminkan aturan server: barangnya
     * dibawa pulang pembeli dan sudah keluar dari ledger pada dokumen ini juga, jadi tak akan
     * pernah ada balance atasnya. Slip yang selamanya "belum diretur" akan berdiri di menu
     * Balance stock sebagai pekerjaan hantu.
     */
    isReturned: !input.outletId,
    /*
     * Tautan ke tagihannya, dan itulah yang membuat pembayaran walk-in menemukan tagihan
     * penjualan INI — bukan tagihan penjualan van lain yang kebetulan juga tanpa outlet.
     * Konsinyasi tak punya tagihan untuk ditunjuk; ia terbit belakangan lewat balance.
     */
    invoiceId: input.confirmWithInvoice ? payload.invoiceId : null,
    subtotal,
    notes: payload.notes,
    photoUrls: payload.photoUrls,
    createdAt: clock.now().toISOString(),
    items: input.items.map((item) => ({
      productId: item.productId,
      qty: item.qty,
      unitPrice: item.unitPrice,
      subtotal: item.qty * item.unitPrice,
    })),
    createdTz: payload.createdTz,
  };
  cache.insertPendingQuotation(quotation);

  /*
   * Direct sale menerbitkan tagihan SEKARANG, di perangkat — bukan menunggu server.
   *
   * Alasannya bukan kecepatan melainkan kemungkinan: outlet membayar di tempat, kuitansi
   * atasnya menunjuk id invoice, dan sales bisa seharian tanpa sinyal. Bila barisnya baru
   * lahir saat jawaban server tiba, pembayaran hari itu mustahil dicatat dan uang yang
   * sudah di tangan baru punya dokumen besok.
   *
   * Yang TIDAK dikarang: `docNo` (deret milik server) dan `dueDate` (dihitung server dari
   * termin outlet). Keduanya kosong, dan layar wajib mengatakannya apa adanya.
   *
   * Konsinyasi tidak lewat sini: tagihannya memang belum ada, ia terbit saat balance stock
   * atas qty yang benar-benar laku.
   */
  if (input.confirmWithInvoice) {
    cache.insertPendingInvoice({
      id: payload.invoiceId,
      docNo: "",
      tripId: current.id,
      outletId: input.outletId,
      outletName: null,
      totalAmount: subtotal,
      paidAmount: 0,
      outstandingAmount: subtotal,
      status: "UNPAID",
      issuedAt: quotation.createdAt,
      dueDate: null,
      items: quotation.items,
      createdTz: payload.createdTz,
    });
  }

  return quotation;
}
