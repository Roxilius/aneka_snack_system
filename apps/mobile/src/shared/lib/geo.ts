import { formatNumber } from "@anekasnack/format";

/**
 * Matematika jarak — MURNI, tanpa menyentuh modul lokasi maupun layar.
 *
 * Ia di sini dan bukan di dalam komponen karena rumusnya tidak punya urusan dengan
 * React: layar yang menghitung sendiri akan menghitung ulang tiap render, dan dua layar
 * yang menyalinnya akan berselisih di digit terakhir tanpa ada yang tahu mana yang benar.
 *
 * Yang dihitung adalah jarak GARIS LURUS (haversine di atas bola berjari-jari rata-rata),
 * bukan jarak tempuh jalan. Bedanya nyata di lapangan — sungai, jalan satu arah, tol yang
 * putarannya jauh — jadi angkanya dipakai untuk MENGURUTKAN dan memberi gambaran "dekat
 * atau jauh", bukan untuk menjanjikan berapa kilometer yang akan ditempuh van. Jarak
 * tempuh yang sebenarnya adalah urusan aplikasi peta, dan ke sanalah aksi Navigasi
 * mengantar.
 */

/** Jari-jari rata-rata Bumi (IUGG), kilometer. */
const JARI_JARI_BUMI_KM = 6371.0088;

const keRadian = (derajat: number): number => (derajat * Math.PI) / 180;

export interface TitikKoordinat {
  latitude: number;
  longitude: number;
}

/**
 * Jarak garis lurus dua titik, dalam KILOMETER (pecahan).
 *
 * Haversine, bukan rumus jarak Euclid atas selisih derajat: satu derajat bujur di
 * khatulistiwa panjangnya 111 km dan di kutub nol, sehingga rumus datar melaporkan jarak
 * yang salah justru pada arah timur–barat — arah yang paling sering ditempuh rute di
 * Sumatera.
 */
export function jarakKm(a: TitikKoordinat, b: TitikKoordinat): number {
  const dLat = keRadian(b.latitude - a.latitude);
  const dLng = keRadian(b.longitude - a.longitude);
  const lat1 = keRadian(a.latitude);
  const lat2 = keRadian(b.latitude);

  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * JARI_JARI_BUMI_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Jarak → kalimat pendek untuk dibaca sekilas.
 *
 * Satuannya BERPINDAH ke meter di bawah 1 km: "0,4 km" menuntut pembacanya mengalikan
 * sendiri, sedangkan "400 m" langsung terbaca sebagai "di seberang jalan". Di atas 10 km
 * pecahannya dibuang — selisih 300 meter tidak mengubah keputusan siapa pun pada jarak
 * segitu, dan angka berkoma hanya menambah karakter yang harus dipindai.
 *
 * Angkanya lewat `formatNumber` (@anekasnack/format), bukan `toFixed`: pemisah desimal
 * di sini KOMA dan pemisah ribuan TITIK, dan "1.234.6 km" adalah angka yang salah baca.
 */
export function formatJarak(km: number): string {
  if (km < 1) {
    // Dibulatkan ke puluhan meter: GPS ponsel sendiri meleset belasan meter, jadi
    // "437 m" menjanjikan ketelitian yang tidak dimiliki angkanya.
    const meter = Math.round((km * 1000) / 10) * 10;
    return `${formatNumber(meter)} m`;
  }
  if (km < 10) return `${formatNumber(Math.round(km * 10) / 10)} km`;
  return `${formatNumber(Math.round(km))} km`;
}
