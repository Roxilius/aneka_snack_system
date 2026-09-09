import { allocateReceiptFifo } from "@anekasnack/calc";
import { createReceiptPayloadSchema } from "@anekasnack/contracts";
import type { Invoice, Receipt, ReceiptAllocation } from "@anekasnack/types";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { enqueueMutation } from "./enqueue-mutation";
import { FieldMutationError } from "./record-expense";
import type { CreateQuotationDeps } from "./create-quotation";

/**
 * Kuitansi lapangan (§8.5) — mencatat uang yang BARU SAJA berpindah tangan.
 *
 * <b>Ia memenuhi ketiga kriteria usecase (conventions §4.6) dengan taruhan tertinggi di
 * antara mutasi lapangan mana pun</b>: ia UANG, tidak reversibel dari lapangan (pembatalannya
 * wewenang owner lewat `POST /receipts/{id}/void`), dan jalurnya melewati antrean offline.
 *
 * <b>Dua pintu, satu usecase</b> (J12). `activityId` terisi bila ditagih di dalam kunjungan,
 * kosong bila lewat menu pembayaran yang menyapu piutang lama. Yang berbeda hanya itu — aturan
 * uangnya sama persis, dan menyalinnya ke dua jalur berarti dua tempat yang bisa menyimpang
 * tentang berapa yang boleh diterima.
 *
 * <b>Empat pagar berdiri di sini, bukan hanya di server.</b> Begitu entri masuk antrean,
 * satu-satunya yang menemukan cacatnya adalah server — lima percobaan kemudian, saat sales
 * sudah jauh dari toko yang menyerahkan uangnya:
 *
 * 1. trip berjalan, dan kunjungan (bila disebut) masih terbuka;
 * 2. setiap tagihan terpilih benar-benar ADA di perangkat, milik outlet itu, dan masih
 *    bersisa;
 * 3. <b>totalnya tidak melebihi sisa tagihan</b> — kelebihan bayar ditolak server dan tak
 *    punya tempat penampungan mana pun, jadi menerimanya di sini berarti uang yang mengantre
 *    berhari-hari lalu gagal permanen;
 * 4. transfer wajib ber-nomor referensi DAN berfoto (D5).
 */

/** Rakitan yang sama dengan mutasi lapangan lain — kuitansi tak menuntut port baru. */
export type CreateReceiptDeps = CreateQuotationDeps;

export interface CreateReceiptInput {
  /**
   * Kosong = ditagih di luar kunjungan (menu pembayaran tingkat trip).
   *
   * WAJIB pada penerimaan WALK-IN: tagihannya tak beroutlet, jadi kunjungan inilah
   * satu-satunya yang bisa menerangkan uang ini milik penjualan yang mana.
   */
  activityId?: string | null;
  /** `null` = penerimaan WALK-IN — pembeli perorangan di depan van tak punya outlet. */
  outletId: string | null;
  selectedInvoiceIds: string[];
  cashAmount: number;
  transferAmount: number;
  transferRef?: string | null;
  notes?: string | null;
  /** URI berkas LOKAL; mesin sinkron yang menukarnya dengan URL hasil presign (§17.3). */
  evidenceUris?: string[];
}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  id: "Kuitansi",
  activityId: "Kunjungan",
  outletId: "Outlet",
  tripId: "Trip berjalan",
  selectedInvoiceIds: "Tagihan yang dibayar",
  cashAmount: "Uang tunai",
  transferAmount: "Transfer",
  transferRef: "Nomor referensi transfer",
  evidenceUrls: "Foto bukti transfer",
};

export function createReceipt(deps: CreateReceiptDeps, input: CreateReceiptInput): Receipt {
  const { outbox, cache, trip, clock, id } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — pembayaran tidak bisa dicatat.");
  }
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError(
      "Trip belum berangkat; pembayaran hanya bisa dicatat setelah van dimuat.",
    );
  }

  /*
   * Kunjungan diperiksa hanya bila DISEBUT — kuitansi tanpa kunjungan adalah bentuk yang sah
   * di jalur ini. Yang tidak boleh adalah kunjungan yang disebut tapi sudah ditutup: server
   * menolaknya, dan penolakan yang datang belakangan tak bisa diperbaiki dari mana pun.
   */
  /**
   * Dari mana daftar tagihan beredar dibaca — dan itu keputusan, bukan detail.
   *
   * Dua sumber, dan yang menentukan BUKAN ada-tidaknya outlet melainkan JENIS kunjungannya:
   * walk-in menelusuri rantai `activity → slip → tagihan` (tagihannya tak beroutlet, jadi tak
   * ada sisi kedua untuk mencocokkannya), sedangkan penerimaan dari outlet membaca seluruh
   * tagihan beredar toko itu.
   *
   * Berbentuk fungsi supaya narrowing `activityId`/`outletId` yang sudah dipastikan di sini
   * ikut terbawa — dan tidak perlu ditegaskan ulang dengan `!` di bawah, yang justru
   * menghilangkan pemeriksaan yang baru saja dilakukan.
   */
  let tagihanBeredar: () => Invoice[];
  if (input.activityId) {
    const activityId = input.activityId;
    const visit = cache.findActivity(activityId);
    if (!visit) {
      throw new FieldMutationError("Kunjungan tidak ditemukan di perangkat ini.");
    }
    const outletId = input.outletId;
    tagihanBeredar =
      visit.kind === "WALK_IN"
        ? () => cache.listOutstandingWalkInInvoices(activityId)
        : () => cache.listOutstandingInvoices(outletId ?? "");
    /*
     * `?? null` di kedua sisi: kunjungan walk-in ber-`outletId` null, dan pembandingan
     * `undefined !== null` akan menolak justru bentuk yang benar. Yang dijaga tetap sama —
     * kuitansi tidak boleh mengaku milik kunjungan yang outletnya berbeda.
     */
    if ((visit.outletId ?? null) !== (input.outletId ?? null)) {
      throw new FieldMutationError("Kunjungan ini bukan milik outlet yang membayar.");
    }
    if (visit.status !== "STARTED" || visit.serviceType !== "NORMAL") {
      throw new FieldMutationError(
        "Kunjungan ini sudah ditutup; pembayarannya dicatat lewat menu Pembayaran.",
      );
    }
  } else {
    /*
     * Tanpa outlet DAN tanpa kunjungan, uang ini tak bisa ditautkan ke apa pun: seluruh
     * tagihan walk-in ber-`outletId` null, jadi tak ada sisi kedua yang bisa mencocokkannya.
     */
    if (!input.outletId) {
      throw new FieldMutationError("Pembayaran di van wajib menyebut penjualannya.");
    }
    const outletId = input.outletId;
    tagihanBeredar = () => cache.listOutstandingInvoices(outletId);
  }

  if (input.selectedInvoiceIds.length === 0) {
    throw new FieldMutationError("Belum ada tagihan yang dipilih.");
  }

  /*
   * Tagihan dibaca dari cache, BUKAN diterima dari layar. Yang dijaga bukan kerapian
   * melainkan bahwa uang tidak dialokasikan ke tagihan outlet lain atau tagihan yang sudah
   * lunas — dan justru itulah yang akan salah bila angkanya datang dari daftar yang
   * kebetulan sudah usang di layar.
   */
  const outstandingInvoices = tagihanBeredar();
  const selected = input.selectedInvoiceIds.map((invoiceId) => {
    const invoice = outstandingInvoices.find((row) => row.id === invoiceId);
    if (!invoice) {
      throw new FieldMutationError(
        "Ada tagihan terpilih yang sudah lunas atau tidak ada di perangkat ini. Segarkan lalu ulangi.",
      );
    }
    return invoice;
  });

  const total = input.cashAmount + input.transferAmount;
  if (total <= 0) {
    throw new FieldMutationError("Jumlah pembayaran belum diisi.");
  }
  const remaining = selected.reduce((sum, invoice) => sum + (invoice.outstandingAmount ?? 0), 0);
  if (total > remaining) {
    /*
     * Kelebihan bayar DITOLAK, tidak disimpan sebagai saldo — aturan yang sama dengan server.
     * Tempat menampungnya memang tak ada lagi sejak saldo kredit outlet dicabut, jadi
     * menerimanya berarti uang yang masuk antrean lalu gagal permanen di ujung.
     */
    throw new FieldMutationError(
      "Jumlah pembayaran melebihi sisa tagihan yang dipilih. Pilih tagihan lain atau kurangi nominalnya.",
    );
  }
  /*
   * Walk-in wajib dibayar LUNAS sekaligus (W8). Piutang melekat pada outlet, dan pembeli
   * perorangan tidak meninggalkan alamat untuk didatangi lagi — sisa yang tak terbayar di
   * sini adalah uang yang tak akan pernah tertagih oleh siapa pun. Pagar di atas sudah
   * menjamin `total ≤ Σ sisa`; yang dituntut di sini adalah SAMA DENGAN.
   *
   * Server menolaknya juga (`WALK_IN_PAYMENT_MISMATCH`), tetapi penolakan yang datang lima
   * percobaan kemudian tiba setelah uangnya diterima dan pembelinya pergi.
   */
  if (!input.outletId && total !== remaining) {
    throw new FieldMutationError(
      "Penjualan di van wajib dibayar lunas sekaligus — sisanya tidak bisa ditagih belakangan.",
    );
  }

  const evidenceUrls = input.evidenceUris ?? [];
  if (input.transferAmount > 0) {
    if (!input.transferRef?.trim()) {
      throw new FieldMutationError("Nomor referensi transfer belum diisi.");
    }
    if (evidenceUrls.length === 0) {
      throw new FieldMutationError("Foto bukti transfer belum diambil.");
    }
  }

  const receiptId = id.uuid();
  const payload = {
    id: receiptId,
    activityId: input.activityId ?? null,
    outletId: input.outletId,
    tripId: current.id,
    selectedInvoiceIds: input.selectedInvoiceIds,
    cashAmount: input.cashAmount,
    transferAmount: input.transferAmount,
    transferRef: input.transferRef?.trim() || null,
    notes: input.notes ?? null,
    evidenceUrls,
    createdTz: clock.timeZone(),
  };

  const parsed = createReceiptPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data pembayaran tidak sah."),
    );
  }

  enqueueMutation(
    { outbox, clock, id },
    {
      entity: "RECEIPT",
      endpoint: "/api/receipts",
      method: "POST",
      payload: parsed.data,
      /*
       * WAJIB diisi walau kuitansi tunai tak berfoto: `photoTripId` yang menentukan di
       * bawah key mana bukti transfer diunggah, dan server menolak URL yang segmen tripnya
       * tak cocok (§17.2). Entri tanpa foto melewatinya tanpa biaya apa pun.
       */
      photoTripId: current.id,
    },
  );

  /*
   * Alokasi dihitung lewat `@anekasnack/calc`, bukan rumus sendiri.
   *
   * Server membagi uangnya FIFO tagihan tertua lebih dulu; angka yang dipajang di perangkat
   * harus lahir dari aturan yang SAMA, sebab yang dibacakan sales ke pemilik toko adalah
   * angka di layarnya. Dua rumus akan menyimpang tepat pada pembayaran yang persis melunasi
   * satu tagihan — dan yang menyimpang di sana bukan totalnya melainkan tagihan MANA yang
   * dinyatakan lunas.
   */
  const allocation = allocateReceiptFifo(
    selected.map((invoice) => ({
      invoiceId: invoice.id,
      issuedAt: invoice.issuedAt ?? "",
      outstanding: invoice.outstandingAmount ?? 0,
    })),
    total,
  );
  const allocations: ReceiptAllocation[] = allocation.allocations.map((line) => ({
    invoiceId: line.invoiceId,
    allocatedAmount: line.allocatedAmount,
  }));

  const receipt: Receipt = {
    id: receiptId,
    /*
     * Nomor dokumen milik SERVER (`DocumentNumberClient`) — baris optimistic tidak
     * mengarangnya. Kosong terbaca jelas sebagai "belum bernomor"; nomor karangan akan
     * dibacakan ke pemilik toko lalu tidak cocok dengan apa pun di kantor.
     */
    docNo: "",
    activityId: payload.activityId,
    outletId: input.outletId,
    tripId: current.id,
    // Diturunkan dari ada-tidaknya outlet, bukan diterima dari layar: kuitansi walk-in
    // adalah kuitansi yang tak menempel pada toko mana pun, dan itu satu-satunya bedanya.
    isWalkIn: !input.outletId,
    totalAmount: total,
    cashAmount: input.cashAmount,
    transferAmount: input.transferAmount,
    transferRef: payload.transferRef,
    notes: payload.notes,
    receivedAt: clock.now().toISOString(),
    receivedByUserId: "",
    status: "ACTIVE",
    allocations,
    evidenceUrls,
    createdTz: payload.createdTz,
  };
  cache.insertPendingReceipt(receipt);

  /*
   * Sisa tagihan lokal berkurang SEKARANG, tidak menunggu server.
   *
   * Tanpa ini, kunjungan berikutnya di outlet yang sama memajang tagihan yang barusan dibayar
   * sebagai tagihan yang masih utuh — dan yang terjadi bukan sekadar angka yang meleset,
   * melainkan sales yang menagihnya untuk kedua kalinya kepada orang yang sama.
   */
  cache.shiftInvoicePaid(allocations, 1);

  return receipt;
}
