import { useMemo } from "react";
import type { Outlet, PriceCodeOption, SyncProvince } from "@anekasnack/types";
import { outletsDao, priceCodesDao, provincesDao } from "@/src/db/dao";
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
 * Pilihan provinsi pada form outlet baru.
 *
 * Isinya datang dari `/sync/pull`, jadi perangkat yang belum pernah sinkron memegang daftar
 * KOSONG — dan itu keadaan yang wajib DIKATAKAN layar, bukan didiamkan sebagai pemilih yang
 * kebetulan tak punya isi.
 */
export function useProvinces(): SyncProvince[] {
  const { data } = useLiveQuery(provincesDao.provincesQuery());
  return useMemo(() => provincesDao.toDomain(data), [data]);
}

/** Pilihan golongan harga — OPSIONAL di form; kosong berarti seluruh produk harga dasar. */
export function usePriceCodeOptions(): PriceCodeOption[] {
  const { data } = useLiveQuery(priceCodesDao.optionsQuery());
  return useMemo(() => priceCodesDao.optionsToDomain(data), [data]);
}

/**
 * Outlet yang barisnya masih LOKAL — `POST /outlets`-nya belum terkirim.
 *
 * Yang sudah tersinkron sengaja TIDAK ikut: begitu kantor mengenalnya, ia outlet biasa yang
 * tempatnya di Rencana kunjungan, dan mempertahankannya di sini membuat layar pendaftaran
 * perlahan berubah menjadi daftar outlet kedua yang bersaing dengan yang asli.
 *
 * Dibaca dari kolom `synced`, bukan dari antrean outbox: entri yang sudah terkirim tetapi
 * belum tersusul `/sync/pull` juga masih lokal — dan keduanya sama-sama berarti "kantor
 * belum tentu tahu".
 */
export function useLocalOutlets(): Outlet[] {
  const { data } = useLiveQuery(outletsDao.localOutletsQuery());
  return useMemo(() => outletsDao.toDomain(data), [data]);
}
