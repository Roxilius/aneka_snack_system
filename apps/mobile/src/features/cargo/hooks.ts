import { useCallback, useMemo } from "react";
import type { CargoShipment } from "@anekasnack/types";
import { cargoShipmentsDao, catalogDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { labelProduk } from "@/src/shared/lib/product-label";

/**
 * Screen → hook → DAO. Bacaan REAKTIF terhadap SQLite, jadi perubahan yang baru ditulis
 * usecase langsung muncul tanpa layar perlu tahu apa pun tentang outbox.
 *
 * Hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa membocorkan
 * bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan menangkapnya
 * karena memang tak ada impor yang salah.
 */

/**
 * Kiriman yang MENUNGGU diambil dipisah dari riwayat.
 *
 * Bukan sekadar penyortiran: kiriman `IN_TRANSIT` adalah pekerjaan yang harus DIDATANGKAN
 * ke layar sales — pola banner antrean `owner/outlets` di web — sementara yang sudah
 * `PICKED_UP` hanya catatan. Menggabungkannya membuat sales harus memindai daftar untuk
 * menemukan apa yang perlu dikerjakan hari ini.
 */
export function useCargoShipments(): {
  data: CargoShipment[];
  menunggu: CargoShipment[];
} {
  const { data } = useLiveQuery(cargoShipmentsDao.cargosQuery());
  const semua = useMemo(() => cargoShipmentsDao.toDomain(data), [data]);
  return {
    data: semua,
    menunggu: useMemo(() => semua.filter((c) => c.status === "IN_TRANSIT"), [semua]),
  };
}

/**
 * Nama produk menurut katalog yang ada DI PERANGKAT ini.
 *
 * Ada karena `PackingListItem` — isi packing list cargo — hanya membawa `productId`, tanpa
 * `productName` (berbeda dari `TopupRequestItem` dan `StockTitipItem` yang membawanya).
 * Tanpa pencarian ini, riwayat kiriman hanya bisa menyebut jumlah tanpa menyebut barang
 * apa, dan sales tidak punya cara mengetahui isi kiriman yang sudah lewat.
 *
 * Dipanggil SEKALI di layar lalu dioperkan ke tiap kartu: memanggilnya per kartu berarti
 * satu langganan `useLiveQuery` atas seluruh katalog untuk setiap baris riwayat.
 *
 * Cadangannya `labelProduk` — sama dengan seluruh layar lain. Produk yang tak ada di
 * katalog perangkat (katalog belum tersinkron, atau produknya sudah dihapus setelah
 * kirimannya terbit) MENGAKU tidak dikenali alih-alih memuntahkan UUID, yang tak bisa
 * ditindaklanjuti siapa pun di loket.
 */
export function useNamaProduk(): (productId: string) => string {
  const { data } = useLiveQuery(catalogDao.productsQuery());
  const peta = useMemo(
    () => new Map(catalogDao.toDomain(data).map((p) => [p.id, p.name])),
    [data],
  );
  return useCallback((productId: string) => labelProduk(peta.get(productId)), [peta]);
}
