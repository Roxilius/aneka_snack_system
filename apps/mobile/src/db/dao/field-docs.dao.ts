import { and, desc, eq, isNotNull } from "drizzle-orm";
import type {
  CargoReceivedItem,
  CargoShipment,
  Expense,
  StockTitip,
  TopupRequest,
} from "@anekasnack/types";
import { db } from "../client";
import {
  cargoShipments,
  stockTitips,
  topupRequests,
  tripExpenses,
} from "../schema/field-docs";
import {
  cargoToRow,
  cargosToDomain,
  expenseToRow,
  expensesToDomain,
  titipToRow,
  titipsToDomain,
  topupToRow,
  topupsToDomain,
} from "../mappers/field-docs.mapper";

/**
 * DAO dokumen lapangan (§6.2–6.4, §12).
 *
 * Masing-masing punya tiga bentuk baku: `*Query()` (belum dieksekusi, untuk `useLiveQuery`),
 * `toDomain`, dan `list*()`. Plus dua penulis yang berbeda peran, dan perbedaannya penting:
 *
 * - `upsertMany` — hasil BACA online. Menandai `synced: true`.
 * - `insertPending` — baris OPTIMISTIC dari mutasi yang baru dicatat di perangkat.
 *   Menandai `synced: false` supaya layar bisa menyebutnya "menunggu terkirim".
 *
 * Dua cara baris optimistic akhirnya bertemu versi server, dan keduanya diperlukan:
 *
 * - Dokumen yang MEMPERBARUI sesuatu yang sudah dikenal server (titipan diambil sebagian,
 *   cargo ditandai terambil) ber-id server, jadi `upsertMany` menimpanya begitu saja.
 * - Dokumen yang LAHIR offline (biaya, top-up, penitipan baru) tak punya id server —
 *   `POST` yang bersangkutan tidak menerima id dari klien. Baris itu dibuang oleh
 *   `prunePending` begitu entri outbox-nya tak lagi mengantre.
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */

/**
 * Buang baris optimistic yang entrinya SUDAH tak mengantre lagi.
 *
 * Dibutuhkan karena `POST /expenses` dan `POST /stock/titips` tidak menerima id dari klien
 * — server menerbitkannya sendiri. Baris optimistic karena itu memakai `clientId` entri
 * outbox sebagai id, dan tak akan pernah tertimpa versi server lewat `upsertMany`. Yang
 * menautkan keduanya adalah entri outbox: begitu ia tak lagi `pending`, server sudah punya
 * catatannya dan baris lokal boleh hilang — pembacaan online berikutnya membawa versi
 * aslinya lengkap dengan nomor dokumen.
 *
 * Dipanggil dengan daftar `clientId` yang MASIH `pending`; sisanya dibuang. Sengaja begitu
 * arahnya, bukan "buang yang sudah synced": entri yang gagal permanen (`needs_review`) juga
 * tak akan pernah sampai ke server, dan barisnya tidak boleh menggantung selamanya sebagai
 * "menunggu terkirim" yang tak pernah terkirim.
 *
 * Baris berpenanda `synced: true` tak pernah tersentuh — itu milik server.
 */
function prunePendingRows(
  table: typeof tripExpenses | typeof stockTitips | typeof topupRequests,
  stillPending: string[],
): void {
  // Disaring `client_id IS NOT NULL`, bukan sekadar `synced = false`: dokumen SERVER yang
  // sedang menunggu pembaruan terkirim (titipan yang baru diambil sebagian) juga bertanda
  // belum tersinkron, dan menghapusnya berarti menghilangkan barang yang benar-benar ada.
  const rows = db
    .select({ id: table.id, clientId: table.clientId })
    .from(table)
    .where(and(eq(table.synced, false), isNotNull(table.clientId)))
    .all();
  for (const row of rows) {
    if (row.clientId && !stillPending.includes(row.clientId)) {
      db.delete(table).where(eq(table.id, row.id)).run();
    }
  }
}

export const tripExpensesDao = {
  expensesQuery() {
    return db.select().from(tripExpenses).orderBy(desc(tripExpenses.spentAt));
  },

  toDomain: expensesToDomain,

  list(): Expense[] {
    return expensesToDomain(this.expensesQuery().all());
  },

  listByTrip(tripId: string): Expense[] {
    return expensesToDomain(
      db
        .select()
        .from(tripExpenses)
        .where(eq(tripExpenses.tripId, tripId))
        .orderBy(desc(tripExpenses.spentAt))
        .all(),
    );
  },

  upsertMany(items: Expense[]): void {
    for (const expense of items) {
      const row = expenseToRow(expense);
      db.insert(tripExpenses)
        .values(row)
        .onConflictDoUpdate({ target: tripExpenses.id, set: row })
        .run();
    }
  },

  /** Baris optimistic — belum ada di server, ditandai `synced: false`. */
  insertPending(expense: Expense): void {
    // `id` baris optimistic MEMANG `clientId` entri outbox (lihat `record-expense.ts`);
    // disimpan juga di kolomnya sendiri agar "lahir offline" bisa ditanyakan langsung.
    db.insert(tripExpenses)
      .values({ ...expenseToRow(expense, false), clientId: expense.id })
      .run();
  },

  prunePending(stillPending: string[]): void {
    prunePendingRows(tripExpenses, stillPending);
  },
};

export const topupRequestsDao = {
  topupsQuery() {
    return db.select().from(topupRequests).orderBy(desc(topupRequests.requestedAt));
  },

  toDomain: topupsToDomain,

  list(): TopupRequest[] {
    return topupsToDomain(this.topupsQuery().all());
  },

  upsertMany(items: TopupRequest[]): void {
    for (const request of items) {
      const row = topupToRow(request);
      db.insert(topupRequests)
        .values(row)
        .onConflictDoUpdate({ target: topupRequests.id, set: row })
        .run();
    }
  },

  insertPending(request: TopupRequest): void {
    db.insert(topupRequests)
      .values({ ...topupToRow(request, false), clientId: request.id })
      .run();
  },

  prunePending(stillPending: string[]): void {
    prunePendingRows(topupRequests, stillPending);
  },
};

export const cargoShipmentsDao = {
  cargosQuery() {
    return db.select().from(cargoShipments).orderBy(desc(cargoShipments.shippedAt));
  },

  toDomain: cargosToDomain,

  list(): CargoShipment[] {
    return cargosToDomain(this.cargosQuery().all());
  },

  find(id: string): CargoShipment | null {
    const row = db.select().from(cargoShipments).where(eq(cargoShipments.id, id)).get();
    return row ? cargosToDomain([row])[0] ?? null : null;
  },

  upsertMany(items: CargoShipment[]): void {
    for (const shipment of items) {
      const row = cargoToRow(shipment);
      db.insert(cargoShipments)
        .values(row)
        .onConflictDoUpdate({ target: cargoShipments.id, set: row })
        .run();
    }
  },

  /**
   * Tandai kiriman sudah diambil, sebelum servernya tahu — berikut apa yang diterima.
   *
   * Pengambilan cargo tidak punya tabel sendiri; yang diingat perangkat adalah keempat
   * kolom di baris kiriman itu sendiri. Jumlah terima ikut disimpan karena perangkat sudah
   * memegangnya saat mutasinya mengantre: membuangnya membuat riwayat hanya bisa memajang
   * isi surat jalan sampai ada jaringan, tepat pada keadaan yang paling sering terjadi di
   * lapangan.
   *
   * `synced: false` menahan semuanya sebagai klaim lokal sampai outbox benar-benar
   * terkirim — tanpa itu, sales yang offline akan melihat kiriman kembali berstatus
   * `IN_TRANSIT` setiap kali layarnya dimuat ulang, dan mencoba mengambilnya lagi.
   */
  markPickedUp(
    id: string,
    pickup: {
      pickedAt?: string | null;
      notes?: string | null;
      receivedItems: CargoReceivedItem[];
    },
  ): void {
    db.update(cargoShipments)
      .set({
        status: "PICKED_UP",
        pickedAt: pickup.pickedAt ?? null,
        // Kolomnya `pickup_notes`, BUKAN `notes`: yang terakhir itu catatan gudang, dan
        // menimpanya akan menghapus keterangan yang justru dipakai sales membaca kiriman.
        pickupNotes: pickup.notes ?? null,
        receivedItems: JSON.stringify(pickup.receivedItems),
        synced: false,
      })
      .where(eq(cargoShipments.id, id))
      .run();
  },
};

export const stockTitipsDao = {
  /**
   * TIDAK disaring per trip, dan itu inti aturannya: titipan yang belum diambil bertahan
   * MELEWATI penutupan trip (UC-O-17 Alt-A). Barang perusahaan yang masih berada di tempat
   * orang lain tidak boleh hilang dari daftar hanya karena tripnya selesai.
   */
  titipsQuery() {
    return db.select().from(stockTitips).orderBy(desc(stockTitips.titipedAt));
  },

  toDomain: titipsToDomain,

  list(): StockTitip[] {
    return titipsToDomain(this.titipsQuery().all());
  },

  find(id: string): StockTitip | null {
    const row = db.select().from(stockTitips).where(eq(stockTitips.id, id)).get();
    return row ? titipsToDomain([row])[0] ?? null : null;
  },

  upsertMany(items: StockTitip[]): void {
    for (const titip of items) {
      const row = titipToRow(titip);
      db.insert(stockTitips)
        .values(row)
        .onConflictDoUpdate({ target: stockTitips.id, set: row })
        .run();
    }
  },

  insertPending(titip: StockTitip): void {
    db.insert(stockTitips)
      .values({ ...titipToRow(titip, false), clientId: titip.id })
      .run();
  },

  /**
   * Terapkan pengambilan SEBAGIAN secara lokal: naikkan `pickedQty` per baris, dan ubah
   * status ke `PICKED_UP` HANYA bila seluruh baris habis — aturan yang sama persis dengan
   * `TitipServiceImpl.pickup`. Sisa sebanyak apa pun membuat dokumennya tetap `OPEN`.
   */
  applyPending(titip: StockTitip): void {
    // `clientId` sengaja DIKELUARKAN dari `set`: titipan yang lahir offline lalu diambil
    // sebagian harus tetap membawa penandanya, dan titipan server harus tetap tanpa. Menulis
    // `null` di sini akan membuat yang pertama luput dari pembersihan antrean selamanya.
    const { clientId: _abaikan, ...row } = titipToRow(titip, false);
    db.insert(stockTitips)
      .values(row)
      .onConflictDoUpdate({ target: stockTitips.id, set: row })
      .run();
  },

  /**
   * Hanya membuang titipan yang LAHIR di perangkat ini (id = `clientId` outbox). Titipan
   * yang sedang menunggu pengambilan-sebagian tetap ber-id server, jadi `stillPending`
   * yang tak memuatnya tidak akan menghapusnya — pembacaan online berikutnya cukup
   * menimpanya lewat `upsertMany`.
   */
  prunePending(stillPending: string[]): void {
    prunePendingRows(stockTitips, stillPending);
  },
};
