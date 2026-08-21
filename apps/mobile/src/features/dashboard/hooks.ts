import { useCallback, useEffect, useMemo, useState } from "react";
import type { SalesDashboard } from "@anekasnack/types";
import { dashboardDao, outboxDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { refreshSalesDashboard } from "./api";

/**
 * Screen → hook → DAO. Bacaan REAKTIF terhadap SQLite: begitu `refreshSalesDashboard`
 * menulis cache, layar berubah sendiri tanpa memegang salinan datanya di state.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan
 * menangkapnya karena memang tak ada impor yang salah.
 */

export function useSalesDashboard(): {
  data: SalesDashboard | null;
  fetchedAt: string | null;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const { data: rows } = useLiveQuery(dashboardDao.dashboardQuery());
  const cached = useMemo(() => dashboardDao.toDomain(rows), [rows]);

  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Kegagalan sengaja DITELAN menjadi pesan, bukan dilempar (pola `useFieldRefresh`).
   * Sales yang kehilangan sinyal di tengah rute tidak butuh layar merah — ia butuh tahu
   * bahwa angka di depannya mungkin bukan yang terbaru. Cache-nya sudah terpajang.
   */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshSalesDashboard();
      setError(null);
    } catch (err) {
      // Sebabnya dicatat ke konsol meski layar hanya menyebut kalimat ramah — lihat
      // alasan lengkapnya di `SyncScreen`. Kartu yang berbunyi "gagal menyegarkan" tak
      // membedakan sinyal putus dari tolakan skema, dan keduanya diperbaiki di tempat
      // yang sama sekali berbeda.
      console.warn("[dashboard] gagal menyegarkan:", err);
      setError("Gagal menyegarkan. Yang tampil adalah data terakhir yang tersimpan.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  /**
   * Segarkan saat layar dibuka. `void` disengaja: kegagalannya sudah ditangani di dalam
   * `refresh`, dan promise yang tak ditangani di `useEffect` muncul sebagai layar merah
   * untuk keadaan yang justru dirancang terjadi di lapangan.
   */
  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data: cached?.data ?? null, fetchedAt: cached?.fetchedAt ?? null, refreshing, error, refresh };
}

/**
 * Reaktif: jumlah mutasi yang belum terkirim.
 *
 * Sengaja TIDAK mengimpor `features/sync` meski hook senama sudah ada di sana — impor
 * lintas-fitur dilarang dan ditegakkan lint. Yang dipakai bersama adalah DAO-nya, dan
 * itu memang lapisan yang boleh dipakai keduanya.
 */
export function usePendingOutboxCount(): number {
  const { data } = useLiveQuery(outboxDao.pendingQuery());
  return data.length;
}
