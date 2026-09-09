import type { OutboxEntity } from "@anekasnack/contracts";

/**
 * Nama manusiawi untuk entitas antrean outbox.
 *
 * Ada karena layar Sinkron sempat memajang nilai enum apa adanya — `TOPUP_REQUEST`,
 * `TITIP_PICKUP` — kepada sales di pinggir jalan. Itu kelas kesalahan yang sama dengan
 * memajang UUID: token teknis yang benar bagi programnya dan tidak bisa ditindaklanjuti
 * oleh orang yang membacanya. Daftar antrean baru berguna bila pemiliknya bisa mengenali
 * mana catatan miliknya.
 *
 * Kalimatnya sengaja menyebut PEKERJAANNYA ("Penitipan barang"), bukan nama endpoint,
 * supaya cocok dengan judul layar tempat mutasi itu dibuat.
 */
export const LABEL_ENTITAS: Record<OutboxEntity, string> = {
  OUTLET: "Outlet baru",
  TOPUP_REQUEST: "Permintaan top-up",
  CARGO_PICKUP: "Pengambilan cargo",
  ACTIVITY: "Kunjungan outlet",
  BALANCE_STOCK: "Hitung sisa titipan",
  SWAP: "Tukar barang",
  QUOTATION: "Stock in ke outlet",
  RECEIPT: "Penerimaan pembayaran",
  EXPENSE: "Biaya trip",
  ACTIVITY_PHOTO: "Foto kunjungan",
  TITIP: "Penitipan barang",
  TITIP_PICKUP: "Pengambilan titipan",
  CHECKOUT: "Penutupan kunjungan",
};

/**
 * Entitas yang tidak dikenal TETAP dinamai, bukan dijatuhkan.
 *
 * Nilai baru bisa lahir di `packages/contracts` sebelum peta ini menyusul, dan baris yang
 * hilang dari daftar antrean jauh lebih berbahaya daripada baris berlabel seadanya: sales
 * akan menyangka catatannya sudah terkirim.
 */
export function labelEntitas(entity: string): string {
  return LABEL_ENTITAS[entity as OutboxEntity] ?? "Mutasi lain";
}
