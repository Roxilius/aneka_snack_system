import { useMemo } from "react";
import type { Product, TopupRequest } from "@anekasnack/types";
import { catalogDao, topupRequestsDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";

/**
 * Screen → hook → DAO. Bacaan REAKTIF terhadap SQLite, jadi baris optimistic yang baru
 * ditulis mutasi langsung muncul tanpa layar perlu tahu apa pun tentang outbox.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan
 * menangkapnya karena memang tak ada impor yang salah.
 */

/**
 * Permintaan top-up pada trip berjalan, dengan yang MENUNGGU ditanggapi dipisah.
 *
 * `tertunda` dihitung di sini, bukan di tiap pemakainya: tab Trip memajangnya sebagai
 * lencana dan tab Beranda sebagai baris pekerjaan menunggu, dan dua tempat yang menyaring
 * sendiri berarti dua angka yang bisa berselisih tanpa ada yang terlihat salah. Bentuknya
 * sama dengan `useCargoShipments` dan `useStockTitips` — daftar penuh berdampingan dengan
 * bagian yang menuntut tindakan.
 */
export function useTopupRequests(): { data: TopupRequest[]; tertunda: TopupRequest[] } {
  const { data } = useLiveQuery(topupRequestsDao.topupsQuery());
  const semua = useMemo(() => topupRequestsDao.toDomain(data), [data]);
  return {
    data: semua,
    tertunda: useMemo(() => semua.filter((t) => t.status === "PENDING"), [semua]),
  };
}

/**
 * Katalog produk untuk `shared/ui/ProductPicker`.
 *
 * Pembacaannya ada DI SINI, bukan di dalam komponennya: `ProductPicker` dipakai dua fitur
 * sehingga ia turun ke `shared/ui`, dan lapisan itu tidak boleh mengimpor `db/` (arah
 * dependensinya `db → shared`). Fitur boleh — jadi katalognya dibaca di sini lalu
 * dioperkan sebagai prop. Hook senama berdiri sendiri di `features/titip` dengan alasan
 * yang sama seperti `useCurrentTrip`: impor lintas-fitur dilarang, dan yang boleh dipakai
 * bersama adalah `catalogDao`, bukan hook-nya.
 */
export function useProdukKatalog(): Product[] {
  const { data } = useLiveQuery(catalogDao.productsQuery());
  return useMemo(() => catalogDao.toDomain(data), [data]);
}
