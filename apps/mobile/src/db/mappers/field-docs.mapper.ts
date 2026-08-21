import type {
  CargoReceivedItem,
  CargoShipment,
  CargoStatus,
  Expense,
  ExpenseCategory,
  PackingListItem,
  StockTitip,
  StockTitipItem,
  TitipStatus,
  TopupRequest,
  TopupRequestItem,
  TopupStatus,
} from "@anekasnack/types";
import type {
  CargoShipmentInsert,
  CargoShipmentRow,
  StockTitipInsert,
  StockTitipRow,
  TopupRequestInsert,
  TopupRequestRow,
  TripExpenseInsert,
  TripExpenseRow,
} from "../schema/field-docs";
import { parseJsonArray } from "./json";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk dokumen lapangan (§6.2–6.4, §12).
 *
 * Empat entity dalam satu berkas karena ketiganya berbagi satu bentuk yang sama persis —
 * dokumen ber-`items[]` JSON + penanda `synced` — dan memecahnya jadi empat berkas hanya
 * menyalin komentar yang sama empat kali. Setiap fungsi tetap satu-satunya titik mapping
 * untuk entity-nya.
 *
 * Semuanya MURNI (hanya impor tipe) sehingga bisa diuji di Node.
 */

// ── Biaya trip (§12) ─────────────────────────────────────────────────────────
/**
 * `docNo` boleh kosong di baris OPTIMISTIC — nomor dokumen diterbitkan server, dan
 * mengarang nomor sementara di perangkat berarti sales menyebut angka yang tak akan
 * pernah cocok dengan pembukuan. `photoUrl` selalu null: backend JSON-only.
 */
export function expenseToDomain(row: TripExpenseRow): Expense {
  return {
    id: row.id,
    docNo: row.docNo ?? "",
    tripId: row.tripId,
    category: row.category as ExpenseCategory,
    amount: row.amount,
    photoUrl: null,
    spentAt: row.spentAt,
    notes: row.notes,
    createdTz: row.createdTz,
  };
}

export function expensesToDomain(rows: TripExpenseRow[]): Expense[] {
  return rows.map(expenseToDomain);
}

/**
 * `synced` adalah PARAMETER, bukan konstanta `true` seperti pada mapper cache murni:
 * berkas ini melayani dua penulis sekaligus — hasil baca online (`true`) dan baris
 * optimistic yang masih mengantre di outbox (`false`). Menanam `true` di sini akan
 * membuat baris yang belum terkirim tampak sudah tersimpan di server.
 */
export function expenseToRow(expense: Expense, synced = true): TripExpenseInsert {
  return {
    id: expense.id,
    docNo: expense.docNo || null,
    tripId: expense.tripId,
    category: expense.category,
    amount: expense.amount,
    spentAt: expense.spentAt,
    notes: expense.notes ?? null,
    createdTz: expense.createdTz,
    // Selalu null di sini: mapper melayani baris SERVER. Baris yang lahir offline diisi
    // `clientId`-nya oleh `insertPending` di DAO — lihat alasannya di schema/field-docs.ts.
    clientId: null,
    synced,
  };
}

// ── Top-up (§6.3) ────────────────────────────────────────────────────────────
export function topupToDomain(row: TopupRequestRow): TopupRequest {
  return {
    id: row.id,
    tripId: row.tripId,
    requestedByUserId: row.requestedByUserId ?? "",
    requestedByUserName: row.requestedByUserName,
    destination: row.destination,
    notes: row.notes,
    status: row.status as TopupStatus,
    rejectReason: row.rejectReason,
    cargoShipmentId: row.cargoShipmentId,
    requestedAt: row.requestedAt,
    items: parseJsonArray<TopupRequestItem>(row.items),
    createdTz: row.createdTz,
  };
}

export function topupsToDomain(rows: TopupRequestRow[]): TopupRequest[] {
  return rows.map(topupToDomain);
}

export function topupToRow(request: TopupRequest, synced = true): TopupRequestInsert {
  return {
    id: request.id,
    tripId: request.tripId,
    requestedByUserId: request.requestedByUserId || null,
    requestedByUserName: request.requestedByUserName ?? null,
    destination: request.destination ?? null,
    notes: request.notes ?? null,
    status: request.status,
    rejectReason: request.rejectReason ?? null,
    cargoShipmentId: request.cargoShipmentId ?? null,
    requestedAt: request.requestedAt,
    items: JSON.stringify(request.items),
    createdTz: request.createdTz,
    clientId: null,
    synced,
  };
}

// ── Cargo (§6.2) ─────────────────────────────────────────────────────────────
export function cargoToDomain(row: CargoShipmentRow): CargoShipment {
  return {
    id: row.id,
    docNo: row.docNo,
    tripId: row.tripId,
    topupRequestId: row.topupRequestId,
    expedition: row.expedition,
    trackingNo: row.trackingNo,
    destinationCity: row.destinationCity,
    destinationLoket: row.destinationLoket,
    shippedAt: row.shippedAt,
    estimatedArrivalAt: row.estimatedArrivalAt,
    totalWeightKg: row.totalWeightKg,
    status: row.status as CargoStatus,
    notes: row.notes,
    items: parseJsonArray<PackingListItem>(row.items),
    pickedAt: row.pickedAt,
    pickupNotes: row.pickupNotes,
    // Kolom kosong tetap `null`, TIDAK diratakan menjadi `[]` seperti `items`: null di
    // sini berarti "jumlah terima tidak diketahui" — keadaan sah bagi kiriman yang masih
    // di jalan maupun yang diambil sebelum angkanya mulai disimpan — sedangkan `[]`
    // mengaku pengambilan yang tak membawa satu pun barang.
    receivedItems: row.receivedItems ? parseJsonArray<CargoReceivedItem>(row.receivedItems) : null,
    createdTz: row.createdTz,
  };
}

export function cargosToDomain(rows: CargoShipmentRow[]): CargoShipment[] {
  return rows.map(cargoToDomain);
}

export function cargoToRow(shipment: CargoShipment, synced = true): CargoShipmentInsert {
  return {
    id: shipment.id,
    docNo: shipment.docNo,
    tripId: shipment.tripId,
    topupRequestId: shipment.topupRequestId ?? null,
    expedition: shipment.expedition ?? null,
    trackingNo: shipment.trackingNo ?? null,
    destinationCity: shipment.destinationCity ?? null,
    destinationLoket: shipment.destinationLoket ?? null,
    shippedAt: shipment.shippedAt ?? null,
    estimatedArrivalAt: shipment.estimatedArrivalAt ?? null,
    totalWeightKg: shipment.totalWeightKg ?? null,
    status: shipment.status,
    notes: shipment.notes ?? null,
    items: JSON.stringify(shipment.items),
    pickedAt: shipment.pickedAt ?? null,
    pickupNotes: shipment.pickupNotes ?? null,
    // Ketiadaan jumlah terima disimpan sebagai NULL, bukan `"[]"` — lihat `cargoToDomain`.
    receivedItems: shipment.receivedItems ? JSON.stringify(shipment.receivedItems) : null,
    createdTz: shipment.createdTz,
    synced,
  };
}

// ── Titip (§6.4) ─────────────────────────────────────────────────────────────
export function titipToDomain(row: StockTitipRow): StockTitip {
  return {
    id: row.id,
    tripId: row.tripId,
    sourceLocationId: row.sourceLocationId ?? "",
    titipLocationId: row.titipLocationId ?? "",
    titipPlaceName: row.titipPlaceName,
    titipedAt: row.titipedAt,
    notes: row.notes,
    status: row.status as TitipStatus,
    items: parseJsonArray<StockTitipItem>(row.items),
    createdTz: row.createdTz,
  };
}

export function titipsToDomain(rows: StockTitipRow[]): StockTitip[] {
  return rows.map(titipToDomain);
}

export function titipToRow(titip: StockTitip, synced = true): StockTitipInsert {
  return {
    id: titip.id,
    tripId: titip.tripId,
    sourceLocationId: titip.sourceLocationId || null,
    titipLocationId: titip.titipLocationId || null,
    titipPlaceName: titip.titipPlaceName ?? null,
    titipedAt: titip.titipedAt,
    notes: titip.notes ?? null,
    status: titip.status,
    items: JSON.stringify(titip.items),
    createdTz: titip.createdTz,
    clientId: null,
    synced,
  };
}

/**
 * Sisa yang masih dititipkan pada satu baris. Ditaruh di lapisan mapper — bukan di layar —
 * karena dua tempat memakainya (daftar titipan dan form ambil), dan menghitungnya
 * sendiri-sendiri membuka peluang keduanya berbeda saat `pickedQty` absen.
 */
export const sisaTitipItem = (item: StockTitipItem): number => item.qty - (item.pickedQty ?? 0);

/** Titipan masih punya sisa? Dasar penandaan "belum diambil" di daftar. */
export const titipMasihAdaSisa = (titip: StockTitip): boolean =>
  titip.items.some((item) => sisaTitipItem(item) > 0);
