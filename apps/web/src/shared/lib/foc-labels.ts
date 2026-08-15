/**
 * Label Indonesia untuk barang gratis (FOC) — MURNI, tanpa `"use client"` maupun
 * `server-only`.
 *
 * Ditaruh di `shared/` karena DUA fitur memakainya: `owner/trips` (kartu FOC di detail
 * kunjungan, UC-O-18a) dan `owner/reports` (laporan FOC, UC-O-22). `features/*` dilarang
 * saling impor, jadi menyalinnya berarti satu alasan yang sama disebut dengan dua nama
 * begitu salah satu salinan diperbarui sendirian — alasan yang sama sudah menaruh
 * `stock-labels.ts` dan `trip-params.ts` di sini.
 */
import type { FocReason } from "@anekasnack/types";

/** Sebab barang diberikan cuma-cuma. Katalognya `FOC_REASONS` (@anekasnack/constants). */
export const FOC_REASON_LABEL: Record<FocReason, string> = {
  SAMPLE: "Sampel",
  PROMO: "Promo",
  BONUS: "Bonus pembelian",
  COMPLAINT_COMPENSATION: "Kompensasi keluhan",
  OTHER: "Lainnya",
};

/**
 * Keterangan yang WAJIB menyertai setiap `totalValue` FOC yang dipajang.
 *
 * `totalValue` adalah nilai INFORMASI (Σ qty × harga saat itu) dan tidak pernah masuk
 * hitungan penjualan mana pun. Tanpa kalimat ini, "Rp 22.000" berdiri di sebelah angka
 * penjualan dengan bentuk yang persis sama dan terbaca sebagai pemasukan tambahan —
 * kesalahan baca yang tidak akan pernah terkoreksi sendiri, sebab angkanya memang benar,
 * hanya artinya yang berbeda.
 *
 * Satu kalimat untuk dua layar supaya keduanya tidak menjelaskannya dengan derajat
 * ketegasan yang berbeda.
 */
export const FOC_NOT_REVENUE_NOTE =
  "Nilai barang yang diberikan gratis — bukan pendapatan, tidak masuk hitungan penjualan.";
