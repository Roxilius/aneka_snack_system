/**
 * Terjemahan form trip → payload backend. MURNI, jadi bisa diuji.
 *
 * Yang khas di sini: `createdTz` TIDAK berasal dari form. Ia dibaca dari perangkat saat
 * kirim, sebab yang dicatat adalah tempat orangnya berdiri — bukan wilayah rutenya
 * (pembuat trip belum tentu berada di sana) dan bukan zona server (server berjalan UTC;
 * `UtcTimeZoneVerifier` menolak boot bila bukan, jadi membacanya di sana membuat dokumen
 * turunan tampil 7 jam meleset dari induknya).
 */
import type { CloseTripFormValues, TripFormValues, TripSubmitValues } from "./types";

export function emptyTripForm(): TripFormValues {
  return {
    routeId: "",
    salesUserId: "",
    vanLocationId: "",
    plannedStartDate: "",
    plannedEndDate: "",
    notes: "",
  };
}

/**
 * Zona perangkat sebagai id wilayah IANA.
 *
 * Backend menolak bentuk offset (`"GMT+7"`) dengan sengaja: `Intl.DateTimeFormat` di
 * klien melempar `RangeError` untuk nilai itu, jadi ia akan lolos tersimpan lalu
 * MEMBUAT LAYAR GAGAL setiap kali dokumennya dibuka. `resolvedOptions().timeZone`
 * selalu mengembalikan id wilayah, sehingga aman dilewatkan apa adanya.
 */
export const deviceTimeZone = (): string =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;

export function validateTripForm(values: TripFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.routeId) errors.routeId = "Rute wajib dipilih.";
  if (!values.salesUserId) errors.salesUserId = "Sales wajib dipilih.";
  /**
   * Van SENGAJA tidak wajib (13 Agu 2026). Dikosongkan, backend memakai van milik sales
   * itu dan membuatkannya bila ia belum punya. Dulu wajib, dan itu jalan buntu bagi sales
   * baru: tak ada satu pun endpoint yang bisa membuat lokasi bertipe VAN, sehingga
   * satu-satunya cara menyelesaikan form adalah memilih van milik orang lain — yang
   * mencampur saldo dua sales di satu baris lokasi.
   */
  if (!values.plannedStartDate) errors.plannedStartDate = "Tanggal mulai wajib diisi.";
  /**
   * Diperiksa di sini JUGA, bukan hanya di backend: rentang terbalik adalah salah ketik
   * yang paling sering terjadi pada dua isian tanggal berdampingan, dan menunggu balasan
   * server untuk itu membuat panel berkedip tanpa alasan yang jelas.
   */
  if (
    values.plannedEndDate &&
    values.plannedStartDate &&
    values.plannedEndDate < values.plannedStartDate
  ) {
    errors.plannedEndDate = "Tanggal selesai tidak boleh mendahului tanggal mulai.";
  }
  return errors;
}

export function toSubmitValues(values: TripFormValues, timeZone: string): TripSubmitValues {
  return {
    routeId: values.routeId,
    salesUserId: values.salesUserId,
    // Kosong dikirim sebagai field yang HILANG, bukan string kosong — itulah yang
    // memberitahu backend "pakai van milik sales ini". String kosong akan ditolak
    // sebagai UUID yang tidak sah.
    ...(values.vanLocationId ? { vanLocationId: values.vanLocationId } : {}),
    plannedStartDate: values.plannedStartDate,
    // Kosong dikirim sebagai field yang HILANG, bukan string kosong: "tanpa rencana
    // selesai" berbeda dari "tanggal selesai bernilai kosong".
    ...(values.plannedEndDate ? { plannedEndDate: values.plannedEndDate } : {}),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    createdTz: timeZone,
  };
}

export function emptyCloseTripForm(): CloseTripFormValues {
  return { cashDeposited: "", notes: "" };
}

/**
 * Setoran fisik yang diketik owner → integer Rupiah.
 *
 * `null` berarti "belum diisi ATAU tidak masuk akal", dan dialog menahan pengiriman
 * alih-alih mengarang angka. Rp 0 SAH dan berbeda dari kosong — trip yang seluruh
 * penjualannya transfer memang menyetor nol tunai, dan menyamakan keduanya membuat
 * kasus itu mustahil dicatat.
 */
export function parseCashDeposited(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Titik & spasi pemisah ribuan dibuang — owner mengetik "1.250.000" apa adanya.
  const digits = trimmed.replace(/[.\s]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const value = Number.parseInt(digits, 10);
  return Number.isSafeInteger(value) ? value : null;
}
