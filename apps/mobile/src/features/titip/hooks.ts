import { useMemo } from "react";
import type { Product, StockTitip, Trip } from "@anekasnack/types";
import { catalogDao, stockTitipsDao, tripsDao } from "@/src/db/dao";
import { titipMasihAdaSisa } from "@/src/db/mappers/field-docs.mapper";
import { useLiveQuery } from "@/src/db/reactive";

/**
 * Screen → hook → DAO. Bacaan REAKTIF terhadap SQLite, jadi baris optimistic yang baru
 * ditulis usecase langsung muncul tanpa layar perlu tahu apa pun tentang outbox.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan
 * menangkapnya karena memang tak ada impor yang salah.
 */

/**
 * Titipan yang masih bersisa dipisah, dan sengaja TIDAK disaring per trip: titipan bertahan
 * melewati penutupan trip (UC-O-17 Alt-A). Sales yang melewati loket lama harus tetap
 * melihat barangnya di sana.
 */
export function useStockTitips(): { data: StockTitip[]; bersisa: StockTitip[] } {
  const { data } = useLiveQuery(stockTitipsDao.titipsQuery());
  const semua = useMemo(() => stockTitipsDao.toDomain(data), [data]);
  return {
    data: semua,
    bersisa: useMemo(() => semua.filter(titipMasihAdaSisa), [semua]),
  };
}

/**
 * Trip berjalan — layar ini membutuhkan `vanLocationId`-nya sebagai lokasi ASAL penitipan.
 *
 * Berdiri sendiri, tidak diimpor dari `features/trip`: impor lintas-fitur dilarang dan
 * ditegakkan lint, sedangkan `shared/` tidak boleh mengimpor `db/`. Yang dipakai bersama
 * adalah `tripsDao` — lapisan yang memang boleh dibaca setiap fitur. Alasan lengkap pilihan
 * ini ada di `features/trip/hooks.ts`.
 */
export function useCurrentTrip(): { data: Trip | null } {
  const { data } = useLiveQuery(tripsDao.activeTripQuery());
  return { data: useMemo(() => tripsDao.toTripDomain(data)[0] ?? null, [data]) };
}

/**
 * Katalog produk untuk `shared/ui/ProductPicker`.
 *
 * Pembacaannya ada DI SINI, bukan di dalam komponennya: `ProductPicker` dipakai dua fitur
 * sehingga ia turun ke `shared/ui`, dan lapisan itu tidak boleh mengimpor `db/` (arah
 * dependensinya `db → shared`). Fitur boleh — jadi katalognya dibaca di sini lalu
 * dioperkan sebagai prop.
 */
export function useProdukKatalog(): Product[] {
  const { data } = useLiveQuery(catalogDao.productsQuery());
  return useMemo(() => catalogDao.toDomain(data), [data]);
}
