/**
 * Turunan MURNI untuk audit log viewer — tanpa I/O, tanpa React, tanpa `Date.now()`.
 */
import type { AuditAction, AuditLog, AuditRetention } from "@anekasnack/types";

/** Label aksi. Nilai tak dikenal tak mungkin sampai (dijaga CHECK constraint + zod). */
export const ACTION_LABEL: Record<AuditAction, string> = {
  CREATE: "Dibuat",
  UPDATE: "Diubah",
  DELETE: "Dihapus",
  APPROVE: "Disetujui",
  REJECT: "Ditolak",
};

/**
 * Label entitas. Kuncinya nama TABEL — bentuk yang benar-benar ditulis backend.
 *
 * Sengaja bukan `Record<string, string>` yang lengkap: nilai di luar daftar ini
 * ditampilkan apa adanya lewat {@link entityLabel}, bukan diterjemahkan jadi
 * "Tidak dikenal" — entitas keenam yang muncul sebagai "Tidak dikenal" menyembunyikan
 * persis apa yang sedang dicari pembacanya.
 */
const ENTITY_LABEL: Record<string, string> = {
  outlets: "Outlet",
  price_codes: "Golongan harga",
  products: "Produk",
  users: "Pengguna",
  receipts: "Kuitansi",
  system_settings: "Pengaturan",
  role_permissions: "Izin peran",
};

export const entityLabel = (entityType: string): string =>
  ENTITY_LABEL[entityType] ?? entityType;

/**
 * Siapa pelakunya.
 *
 * Tiga keadaan dibedakan, dan pembedaannya penting: `userId` kosong berarti SISTEM yang
 * melakukannya (job terjadwal) — bukan "tidak diketahui" — sementara `userId` ada tanpa
 * nama berarti akunnya tak lagi bisa dilabeli, dan potongan id-nya tetap ditampilkan
 * supaya baris itu masih bisa dicocokkan dengan baris lain oleh pelaku yang sama.
 */
export function actorLabel(row: Pick<AuditLog, "userId" | "userName">): string {
  if (row.userName) return row.userName;
  if (!row.userId) return "Sistem";
  return `Pengguna ${row.userId.slice(0, 8)}`;
}

export interface DiffRow {
  key: string;
  before: string | null;
  after: string | null;
  changed: boolean;
}

const asText = (value: unknown): string => {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value, null, 2);
};

/**
 * Susun perbandingan sebelum/sesudah baris demi baris (FR-AUDIT-03).
 *
 * **Urutan kuncinya STABIL**: kunci `before` dulu sesuai urutan penyisipannya, lalu kunci
 * yang hanya ada di `after`. Urutan yang berubah antar pembukaan dialog terbaca persis
 * seperti data yang berubah.
 *
 * **`changed` hanya bermakna bila KEDUA sisi ada.** Pada CREATE dan DELETE seluruh baris
 * akan berbeda menurut perbandingan apa pun, dan menyorot semuanya membuat sorotan
 * berhenti menandakan apa-apa — yang membedakan justru dikatakan kepala kolomnya.
 */
export function diffRows(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): DiffRow[] {
  const bothSides = before !== null && after !== null;
  const keys = [
    ...Object.keys(before ?? {}),
    ...Object.keys(after ?? {}).filter((key) => !(key in (before ?? {}))),
  ];

  return keys.map((key) => {
    const beforeText = before ? asText(before[key]) : null;
    const afterText = after ? asText(after[key]) : null;
    return {
      key,
      before: beforeText,
      after: afterText,
      changed: bothSides && beforeText !== afterText,
    };
  });
}

/**
 * Skenario gagal E1 — rentang yang sudah lewat retensi DINYATAKAN, bukan tampil kosong
 * seolah tak pernah ada perubahan.
 *
 * Pembandingnya `oldestRetainedAt` **dari server**: jam browser yang meleset tidak
 * melaporkan "jam saya salah" melainkan memindahkan batas retensi yang sebenarnya
 * ditetapkan jam server dan penyapunya.
 *
 * Kalimatnya berkata "mungkin sudah dihapus", bukan "tidak ada". Penyapunya berjalan
 * BULANAN, jadi baris di antara batas dan sapuan terakhir masih tersimpan — menjanjikan
 * ketiadaan atas data yang ternyata muncul akan membuat pembacanya berhenti mempercayai
 * keterangan mana pun di layar ini.
 */
export function retentionNotice(
  dateFrom: string,
  retention: AuditRetention,
): string | null {
  if (!dateFrom) return null;
  const boundary = retention.oldestRetainedAt.slice(0, 10);
  if (dateFrom >= boundary) return null;

  return (
    `Jejak audit disimpan ${retention.retentionMonths} bulan. Sebagian rentang yang ` +
    `Anda pilih lebih tua dari ${boundary} dan mungkin sudah dihapus otomatis.`
  );
}
