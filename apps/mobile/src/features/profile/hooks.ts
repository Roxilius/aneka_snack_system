import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { outboxDao, syncMetaDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";

/**
 * Screen → hook → DAO. Setiap hook MENGANOTASI return type secara eksplisit: tanpa itu
 * inferensi bisa membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang, dan
 * lint tak akan menangkapnya karena memang tak ada impor yang salah.
 */

/**
 * Waktu sinkron terakhir yang BERHASIL.
 *
 * Dibaca ulang setiap kali layar mendapat FOKUS, bukan lewat langganan reaktif. `sync_meta`
 * adalah satu baris kunci-nilai yang berubah sekali di akhir satu siklus pull; menempelkan
 * `useLiveQuery` padanya menambah mesin tanpa menambah kebenaran. Yang benar-benar perlu
 * dijamin adalah nilainya tidak basi setelah pengguna kembali dari layar Setelan yang baru
 * saja menghapus cache — dan itu persis yang dijawab fokus.
 *
 * `null` = belum pernah tersinkron. Itu keadaan yang SAH (akun baru, perangkat baru), dan
 * layar wajib mengatakannya begitu alih-alih memajang tanggal karangan.
 */
export function useLastSyncedAt(): string | null {
  const [value, setValue] = useState<string | null>(() => syncMetaDao.getSyncedAt());

  useFocusEffect(
    useCallback(() => {
      setValue(syncMetaDao.getSyncedAt());
    }, []),
  );

  return value;
}

/**
 * Reaktif: jumlah mutasi yang belum terkirim.
 *
 * Sengaja TIDAK mengimpor hook senama di `features/sync` maupun `features/dashboard` —
 * impor lintas-fitur dilarang dan ditegakkan lint. Yang dipakai bersama adalah DAO-nya,
 * dan itu memang lapisan yang boleh dipakai ketiganya.
 */
export function usePendingOutboxCount(): number {
  const { data } = useLiveQuery(outboxDao.pendingQuery());
  return data.length;
}
