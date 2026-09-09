import { checkoutPayloadSchema } from "@anekasnack/contracts";
import type { FocReason, FocTransaction } from "@anekasnack/types";
import { kunciStok } from "../ports";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { enqueueMutation } from "./enqueue-mutation";
import { FieldMutationError } from "./record-expense";
import type { CreateQuotationDeps } from "./create-quotation";

/**
 * Checkout — langkah TERAKHIR kunjungan (§10.A.1), sekaligus satu-satunya penerbit FOC.
 *
 * <b>Ia memenuhi ketiga kriteria usecase (conventions §4.6)</b>: ia menggerakkan STOK
 * (barang gratis keluar van), tak bisa dibatalkan dari lapangan begitu terkirim, dan jalurnya
 * melewati antrean offline.
 *
 * <b>Yang dikirim adalah PENUTUPAN kunjungan; FOC adalah efek sampingnya.</b> Checkout tanpa
 * barang gratis — bentuk yang paling lazim — tidak melahirkan dokumen apa pun, dan itulah
 * sebabnya id dari klien (J8) duduk di dalam `foc`, bukan di akar payload.
 *
 * <b>Empat pagar berdiri di sini, bukan hanya di server.</b> Begitu entri masuk antrean,
 * satu-satunya yang menemukan cacatnya adalah server — lima percobaan kemudian, saat sales
 * sudah jauh dari toko yang menerima barangnya:
 *
 * 1. trip berjalan, dan kunjungannya masih terbuka;
 * 2. FOC berisi barang WAJIB berfoto — server menolaknya `FOC_PHOTO_REQUIRED`;
 * 3. <b>stok van cukup</b> untuk setiap barang yang digratiskan;
 * 4. foto tanpa barang DITOLAK — ia bukti atas sesuatu yang tak pernah diberikan.
 *
 * <b>Harga TIDAK dikirim, dan itu keputusan pemilik proyek (24 Agu 2026).</b> Nilai FOC
 * adalah angka informasi yang tak pernah ditagihkan ke siapa pun (§8.4b, §14.1); server
 * menstempelnya dari harga DASAR produk. Layar mobile karena itu tidak memajang rupiah sama
 * sekali — angka yang dipajang klien tapi ditetapkan server hanya bisa berselisih.
 */

/** Rakitan yang sama dengan mutasi lapangan lain — checkout tak menuntut port baru. */
export type CheckoutDeps = CreateQuotationDeps;

export interface CheckoutInput {
  activityId: string;
  /** `null` = menutup penjualan WALK-IN, yang memang tak menempel pada toko mana pun. */
  outletId: string | null;
  /** Kosong / tak disebut = checkout tanpa barang gratis, dan itu bentuk yang paling lazim. */
  focItems?: { productId: string; qty: number }[];
  focReason?: FocReason;
  focNotes?: string | null;
  /** URI berkas LOKAL; mesin sinkron yang menukarnya dengan URL hasil presign (§17.3). */
  focPhotoUris?: string[];
}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  activityId: "Kunjungan",
  "foc.id": "Barang gratis",
  "foc.items": "Barang gratis",
  "foc.items.qty": "Jumlah barang gratis",
  "foc.reason": "Alasan pemberian",
  "foc.photoUrls": "Foto bukti barang gratis",
  "foc.createdTz": "Zona waktu perangkat",
};

export function checkout(deps: CheckoutDeps, input: CheckoutInput): FocTransaction | null {
  const { outbox, cache, trip, clock, id, stock } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — kunjungan tidak bisa ditutup.");
  }
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError(
      "Trip belum berangkat; kunjungan hanya bisa ditutup setelah van dimuat.",
    );
  }

  const visit = cache.findActivity(input.activityId);
  if (!visit) {
    throw new FieldMutationError("Kunjungan tidak ditemukan di perangkat ini.");
  }
  /*
   * `?? null` di kedua sisi: kunjungan walk-in ber-`outletId` null, dan pembandingan
   * `undefined !== null` akan menolak justru bentuk yang benar.
   */
  if ((visit.outletId ?? null) !== (input.outletId ?? null)) {
    throw new FieldMutationError("Kunjungan ini bukan milik outlet yang disebut.");
  }
  if (visit.status !== "STARTED" || visit.serviceType !== "NORMAL") {
    throw new FieldMutationError("Kunjungan ini sudah ditutup.");
  }
  /*
   * Penjualan WALK-IN tidak boleh ditutup selagi tagihannya belum lunas (W8).
   *
   * Pagar di `create-receipt` menuntut setiap kuitansi walk-in melunasi sekaligus — tetapi ia
   * hanya berlaku pada kuitansi yang BENAR-BENAR dicatat. Yang tak dijaganya adalah penjualan
   * yang tak pernah dibayar sama sekali: slipnya terbit, barangnya keluar van, lalu sales
   * menutupnya begitu saja. Yang tertinggal adalah tagihan tanpa outlet — piutang yang
   * melekat pada TIDAK SIAPA-SIAPA.
   */
  if (visit.kind === "WALK_IN") {
    const belumLunas = cache.listOutstandingWalkInInvoices(input.activityId);
    const sisa = belumLunas.reduce((total, invoice) => total + (invoice.outstandingAmount ?? 0), 0);
    if (sisa > 0) {
      throw new FieldMutationError(
        "Penjualan di van belum lunas. Terima dulu sisa pembayarannya, baru tutup penjualannya.",
      );
    }
  }

  const items = input.focItems ?? [];
  const photoUrls = input.focPhotoUris ?? [];

  /*
   * Foto tanpa barang ditolak, bukan dibuang diam-diam — aturan yang sama dengan server.
   * Menerimanya di sini berarti berkas yang mengantre lalu terunggah tanpa pernah bisa
   * ditelusuri ke dokumen mana pun.
   */
  if (items.length === 0 && photoUrls.length > 0) {
    throw new FieldMutationError(
      "Foto sudah diambil tetapi belum ada barang yang dipilih. Pilih barangnya, atau hapus fotonya.",
    );
  }
  if (items.length > 0 && photoUrls.length === 0) {
    throw new FieldMutationError("Foto bukti barang gratis belum diambil.");
  }

  /*
   * Stok van diperiksa per (produk, kondisi) — barang gratis SELALU `GOOD` (J14): yang
   * OBBF atau rusak tidak diserahkan sebagai contoh maupun bonus.
   *
   * Potretnya bisa BASI, dan itu diterima sadar: ia menolak yang JELAS salah, bukan menjamin
   * yang lolos pasti diterima. Otoritasnya tetap server (`STOCK_INSUFFICIENT`).
   */
  const vanQty = stock.qtyByProductCondition(current.vanLocationId);
  const merged = new Map<string, number>();
  for (const item of items) {
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.qty);
  }
  for (const [productId, qty] of merged) {
    if (qty <= 0) {
      throw new FieldMutationError("Ada barang gratis berjumlah nol. Isi jumlahnya atau buang barisnya.");
    }
    const tersedia = vanQty[kunciStok(productId, "GOOD")] ?? 0;
    if (qty > tersedia) {
      throw new FieldMutationError(
        `Stok van tidak cukup untuk salah satu barang gratis (diminta ${qty}, tersedia ${tersedia}).`,
      );
    }
  }

  const focId = id.uuid();
  const createdTz = clock.timeZone();
  const givenAt = clock.now().toISOString();
  const focItems = [...merged].map(([productId, qty]) => ({ productId, qty }));

  const payload = {
    activityId: input.activityId,
    foc:
      focItems.length === 0
        ? null
        : {
            id: focId,
            items: focItems,
            reason: input.focReason ?? ("OTHER" as FocReason),
            notes: input.focNotes ?? null,
            photoUrls,
            createdTz,
          },
  };

  const parsed = checkoutPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data checkout tidak sah."),
    );
  }

  enqueueMutation(
    { outbox, clock, id },
    {
      entity: "CHECKOUT",
      endpoint: "/api/checkout",
      method: "POST",
      payload: parsed.data,
      /*
       * WAJIB diisi walau checkout tanpa FOC tak berfoto: `photoTripId` yang menentukan di
       * bawah key mana foto diunggah, dan server menolak URL yang segmen tripnya tak cocok
       * (§17.2). Entri tanpa foto melewatinya tanpa biaya apa pun.
       */
      photoTripId: current.id,
    },
  );

  /*
   * Kunjungan ditandai tertutup SEKARANG, tidak menunggu server.
   *
   * Tanpa ini hub kunjungan terus melempar sales kembali ke rantai yang baru saja ia
   * selesaikan — dan di daerah tanpa sinyal keadaan itu bertahan berjam-jam.
   */
  cache.markActivityCompleted(input.activityId, givenAt);

  if (focItems.length === 0) {
    return null;
  }

  const foc: FocTransaction = {
    id: focId,
    /*
     * Nomor dokumen milik SERVER (`DocumentNumberClient`) — baris optimistic tidak
     * mengarangnya. Kosong terbaca jelas sebagai "belum bernomor"; nomor karangan akan
     * dibacakan ke pemilik toko lalu tidak cocok dengan apa pun di kantor.
     */
    docNo: "",
    activityId: input.activityId,
    outletId: input.outletId,
    outletName: null,
    tripId: current.id,
    // Diturunkan dari kunjungannya, bukan diterima dari layar — aturan yang sama dengan
    // server, yang membacanya dari `activity.kind` alih-alih dari klaim di badan permintaan.
    isWalkIn: visit.kind === "WALK_IN",
    recipientName: null,
    reason: payload.foc?.reason ?? "OTHER",
    /*
     * NOL, dan itu bukan angka yang terlupa: harganya ditetapkan server dari harga dasar
     * produk, jadi perangkat tak punya nilainya sampai penyegaran berikutnya. Layar memang
     * tidak memajang rupiah FOC sama sekali (keputusan pemilik proyek), sehingga nol di sini
     * tak pernah terbaca siapa pun sebagai "gratisnya bernilai Rp 0".
     */
    totalValue: 0,
    notes: payload.foc?.notes ?? null,
    items: focItems.map((item) => ({ productId: item.productId, qty: item.qty, unitPrice: 0 })),
    photos: photoUrls.map((photoUrl) => ({ id: photoUrl, photoUrl })),
    givenAt,
    givenByUserId: "",
    givenByUserName: null,
    createdTz,
  };
  cache.insertPendingFoc(foc);

  /*
   * Saldo van berkurang SEKARANG. Tanpa ini, slip berikutnya di kunjungan lain meloloskan
   * barang yang sudah tidak ada di van — dan penolakannya baru datang dari server, jauh
   * sesudah sales menyerahkan barangnya.
   */
  stock.applyDelta(
    current.vanLocationId,
    focItems.map((item) => ({ productId: item.productId, condition: "GOOD" as const, delta: -item.qty })),
  );

  return foc;
}
