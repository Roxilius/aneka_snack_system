import { useCallback, useMemo, useState } from "react";
import type { CargoShipment, Expense, StockTitip, TopupRequest, Trip } from "@anekasnack/types";
import {
  cargoShipmentsDao,
  stockTitipsDao,
  topupRequestsDao,
  tripExpensesDao,
  tripsDao,
} from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { titipMasihAdaSisa } from "@/src/db/mappers/field-docs.mapper";
import { refreshTripData } from "./api";

/**
 * Screen → hook → DAO. Seluruh bacaan REAKTIF terhadap SQLite, jadi baris optimistic yang
 * baru ditulis usecase langsung muncul tanpa layar perlu tahu apa pun tentang outbox.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan
 * menangkapnya karena memang tak ada impor yang salah.
 */

export function useCurrentTrip(): { data: Trip | null } {
  const { data } = useLiveQuery(tripsDao.activeTripQuery());
  return { data: useMemo(() => tripsDao.toTripDomain(data)[0] ?? null, [data]) };
}

export function useTripExpenses(): { data: Expense[] } {
  const { data } = useLiveQuery(tripExpensesDao.expensesQuery());
  return { data: useMemo(() => tripExpensesDao.toDomain(data), [data]) };
}

export function useTopupRequests(): { data: TopupRequest[] } {
  const { data } = useLiveQuery(topupRequestsDao.topupsQuery());
  return { data: useMemo(() => topupRequestsDao.toDomain(data), [data]) };
}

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
 * Tarik-untuk-segarkan.
 *
 * Kegagalan sengaja DITELAN menjadi pesan, bukan dilempar: layar sudah menampilkan isi
 * cache, dan sales yang kehilangan sinyal di tengah jalan tidak butuh layar merah — ia
 * butuh tahu bahwa yang dilihatnya mungkin belum yang terbaru.
 */
export function useTripRefresh(): {
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      await refreshTripData();
    } catch {
      setError("Gagal menyegarkan. Yang tampil adalah data terakhir yang tersimpan.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  return { refreshing, error, refresh };
}
