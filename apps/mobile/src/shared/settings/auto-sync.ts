import { useEffect, useState } from "react";
import { PREFERENCE_KEYS } from "@/src/services/preferences";
import { createPersistedPreference } from "@/src/shared/lib/persisted-preference";

/**
 * Setelan "Sinkron otomatis saat online".
 *
 * Menyala secara bawaan — offline-first hanya berguna bila antrean benar-benar terkirim
 * begitu sinyal kembali, dan sales tidak seharusnya perlu ingat menekan tombol.
 *
 * Bisa DIMATIKAN karena tarikan `/sync/pull` berjalan tiap kali konektivitas berubah, dan
 * di daerah dengan sinyal timbul-tenggelam itu terjadi berkali-kali dalam sejam. Saat
 * kuota tipis atau sedang roaming, sales perlu memilih sendiri kapan datanya ditarik.
 *
 * **Yang dimatikan hanya PEMICU OTOMATISNYA.** Tombol "Sinkron sekarang" di tab Sinkron
 * tetap bekerja, dan antrean outbox tidak hilang — ia menunggu sampai ada yang menyuruh.
 * Itu perlu dikatakan di layarnya, sebab sakelar bernama "sinkron" yang dimatikan mudah
 * terbaca sebagai "mutasi saya berhenti tersimpan".
 */
type AutoSyncValue = "on" | "off";

const autoSync = createPersistedPreference<AutoSyncValue>(PREFERENCE_KEYS.autoSync, "on", [
  "on",
  "off",
]);

/**
 * Dipanggil SEKALI di `app/_layout.tsx`. Selama belum termuat, nilainya bawaan (`on`) —
 * dan itu disengaja: bila pembacaan preferensi gagal, yang aman adalah tetap mengirim
 * antrean, bukan diam-diam menahannya.
 */
export function useAutoSyncBootstrap(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void autoSync.load().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  return ready;
}

export function useAutoSyncEnabled(): boolean {
  return autoSync.use() === "on";
}

export function setAutoSyncEnabled(enabled: boolean): void {
  autoSync.set(enabled ? "on" : "off");
}
