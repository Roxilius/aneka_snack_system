import type { Rupiah } from "@anekasnack/types";

/**
 * Pembulatan Rupiah — HALF_UP. WAJIB dipakai di SEMUA langkah perhitungan uang
 * agar hasil klien cocok dengan server ±Rp0 (backend Java pakai RoundingMode.HALF_UP).
 * Untuk angka non-negatif, Math.round() setara HALF_UP.
 */
export const roundRp = (n: number): Rupiah => Math.round(n);

/** Subtotal satu line item = qty × unitPrice (integer). */
export const lineSubtotal = (qty: number, unitPrice: Rupiah): Rupiah => roundRp(qty * unitPrice);

/** Jumlahkan daftar Rupiah. */
export const sumRp = (values: readonly Rupiah[]): Rupiah => values.reduce((a, b) => a + b, 0);

/**
 * Selisih dua harga (mis. harga khusus outlet vs harga dasar, §4.5).
 *
 * Kembaliannya `number`, BUKAN `Rupiah`: selisih boleh negatif sedangkan `rupiahSchema`
 * menolak negatif. Ditaruh di sini — meski isinya satu pengurangan — karena conventions.md
 * §1 melarang aritmetika uang ad-hoc di komponen; satu titik berarti satu titik yang bisa
 * salah, dan pembulatannya ikut aturan HALF_UP yang sama dengan langkah uang lainnya.
 *
 * `+ 0` menormalkan `-0` menjadi `0` — tanpa itu selisih nol tercetak "-0" di layar.
 */
export const deltaRp = (value: Rupiah, reference: Rupiah): number => roundRp(value - reference) + 0;
