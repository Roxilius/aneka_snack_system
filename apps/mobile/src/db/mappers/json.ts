/**
 * Pembacaan kolom JSON string (SQLite tak punya tipe array).
 *
 * SELALU defensif: baris cache bisa rusak karena app terbunuh di tengah tulis, migrasi
 * lama, atau perangkat kehabisan storage. Melempar di sini berarti SATU baris cacat
 * memblokir seluruh daftar — dan itu terjadi di tangan Sales, offline, di lapangan.
 * Lebih baik baris itu tampil tanpa detailnya daripada layar mati total.
 */
export function parseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}
