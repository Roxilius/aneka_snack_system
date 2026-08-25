import { useCallback, useEffect, useState } from "react";
import { subscribeConnectivity } from "@/src/services/network";
import { outboxDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import type { PenyegaranLapangan } from "@/src/shared/lib/field-refresh";
import { runSync } from "./engine";
import { refreshFieldData, refreshOutletDocuments } from "./field";

/** Jalankan sync saat konektivitas kembali online (pemicu netinfo). */
export function useAutoSync(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const unsub = subscribeConnectivity((online) => {
      // Kegagalan sync DITELAN, persis seperti `reconcileOnStart` — dan sengaja tanpa
      // menampilkan apa pun. Sinyal yang baru kembali di lapangan sering langsung putus
      // lagi, dan netinfo memancarkan keadaannya beberapa kali tiap kali berubah; tanpa
      // penangkap di sini, satu penolakan HTTP menjadi layar merah "Uncaught (in promise)"
      // yang muncul berkali-kali untuk keadaan yang justru dirancang untuk terjadi.
      // Antrean outbox tidak hilang: siklus berikutnya mengirimnya lagi.
      if (online) void runSync().catch(() => undefined);
    });
    return unsub;
  }, [enabled]);
}

/** Reaktif: jumlah mutasi yang belum terkirim. Screen → hook → DAO (bukan DB langsung). */
export function usePendingOutboxCount(): number {
  const { data } = useLiveQuery(outboxDao.pendingQuery());
  return data.length;
}

/**
 * Tarik-untuk-segarkan data lapangan.
 *
 * Ada di `src/sync/`, bukan di salah satu fitur, karena ia memanggil orkestrator
 * lintas-fitur `refreshFieldData` — dan modul itu mengimpor `features/*`, jadi fitur tidak
 * boleh menunjuk balik ke sana (siklus). Layar yang membutuhkannya menerima hasilnya
 * sebagai PROP dari route; route ada di lapisan `app`, yang memang boleh mengimpor
 * keduanya.
 *
 * Kegagalan sengaja DITELAN menjadi pesan, bukan dilempar: layar sudah menampilkan isi
 * cache, dan sales yang kehilangan sinyal di tengah jalan tidak butuh layar merah — ia
 * butuh tahu bahwa yang dilihatnya mungkin belum yang terbaru.
 */
export function useFieldRefresh(): PenyegaranLapangan {
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      await refreshFieldData();
    } catch {
      setError("Gagal menyegarkan. Yang tampil adalah data terakhir yang tersimpan.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  /**
   * Segarkan saat layar dibuka, bukan hanya saat ditarik.
   *
   * Ada karena `/sync/pull` menulis trip dalam bentuk SEMPIT (§15.1: id, routeId,
   * outletsInRoute) — tanpa nama rute, status, maupun tanggal. Bentuk penuhnya hanya datang
   * dari `GET /trips/current` di dalam `refreshFieldData`. Selama itu belum jalan, layar
   * Trip memajang "Rute tanpa nama" berstatus `PLANNED` yang DITEBAK mapper, lalu menutup
   * keempat aksi lapangan dengan alasan "menunggu muat van" — padahal tripnya sedang
   * berjalan dan Beranda sudah menampilkannya begitu. Menunggu pengguna menarik layar
   * berarti menunggu ia menebak bahwa yang dilihatnya salah.
   *
   * Pemanggilan ganda (Beranda + tab Trip mount bersamaan) ditangani guard re-entrancy di
   * `refreshFieldData`, bukan di sini.
   */
  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { refreshing, error, refresh };
}

/**
 * Tarik dokumen milik satu outlet saat layar kunjungannya dibuka.
 *
 * Ada di `src/sync/` dengan alasan yang sama seperti {@link useFieldRefresh}: orkestratornya
 * mengimpor `features/*`, jadi fitur tidak boleh menunjuk balik ke sana. Layar menerimanya
 * sebagai PROP dari route.
 *
 * Menyegarkan SEKALI saat outletnya berganti, bukan terus-menerus: slip terbuka berubah
 * hanya karena sales sendiri yang mengubahnya, dan mutasi itu sudah menulis cache secara
 * optimistic.
 */
export function useOutletDocuments(outletId: string | null): void {
  useEffect(() => {
    if (!outletId) return;
    // Kegagalan sengaja diabaikan — lihat catatan di `refreshOutletDocuments`.
    void refreshOutletDocuments(outletId).catch(() => undefined);
  }, [outletId]);
}
