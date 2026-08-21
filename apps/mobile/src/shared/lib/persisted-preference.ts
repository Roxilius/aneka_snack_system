import { useSyncExternalStore } from "react";
import { preferences, type PreferenceKey } from "@/src/services/preferences";

/**
 * Preferensi lokal yang PERSIST dan sekaligus REAKTIF.
 *
 * `services/preferences` hanya tahu cara menulis ke penyimpanan; ia tidak memberi tahu
 * siapa pun ketika nilainya berubah. Tanpa lapisan ini setiap layar yang menampilkan
 * preferensi harus menyimpan salinannya sendiri di `useState`, dan dua layar yang
 * menampilkan preferensi yang sama akan berselisih begitu salah satunya mengubahnya —
 * persis yang terjadi pada sakelar tema bila ia dipajang di dua tempat.
 *
 * Nilainya disimpan sebagai STRING karena `expo-secure-store` memang hanya menerima
 * string; validasi saat baca membuat nilai asing (versi lama, penyuntingan manual)
 * jatuh ke `fallback` alih-alih merusak layar.
 *
 * Sengaja BUKAN zustand: store di `src/stores` ikut dibersihkan `resetAllStores()` saat
 * logout, sedangkan preferensi justru harus bertahan melewati logout — ia setelan
 * perangkat, bukan bagian dari sesi.
 */
export interface PersistedPreference<T extends string> {
  /** Nilai saat ini tanpa React (dipakai lapisan non-komponen). */
  get(): T;
  /** Ubah + simpan. Semua komponen yang memakai `use()` ikut berubah seketika. */
  set(value: T): void;
  /** Langganan reaktif untuk komponen. */
  use(): T;
  /**
   * Baca nilai tersimpan dari perangkat. Dipanggil SEKALI saat app start, sebelum layar
   * pertama tampil — tanpa itu setelan tampak kembali ke bawaan setiap kali app dibuka.
   */
  load(): Promise<T>;
}

export function createPersistedPreference<T extends string>(
  key: PreferenceKey,
  fallback: T,
  allowed: readonly T[],
): PersistedPreference<T> {
  let current: T = fallback;
  const listeners = new Set<() => void>();

  const isValid = (value: string | null): value is T =>
    value !== null && (allowed as readonly string[]).includes(value);

  const emit = () => {
    for (const listener of listeners) listener();
  };

  return {
    get: () => current,

    set(value) {
      if (value === current) return;
      current = value;
      emit();
      void preferences.set(key, value);
    },

    use() {
      return useSyncExternalStore(
        (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        () => current,
        () => current,
      );
    },

    async load() {
      const saved = await preferences.get(key);
      current = isValid(saved) ? saved : fallback;
      emit();
      return current;
    },
  };
}
