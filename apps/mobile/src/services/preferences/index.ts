import * as SecureStore from "expo-secure-store";

/**
 * Preferensi lokal NON-SENSITIF (mode tema, dsb.) — dipisah dari `services/storage`
 * yang khusus token sesi, supaya `clearAll()` saat logout tidak ikut menghapus preferensi
 * dan supaya niat tiap modul tetap jelas.
 *
 * Backend penyimpanan memakai `expo-secure-store` karena sudah menjadi dependensi
 * (tanpa menambah paket baru). Ini satu-satunya titik isolasi: kalau nanti pindah ke
 * AsyncStorage / MMKV, cukup ubah dua fungsi di bawah.
 */
export const PREFERENCE_KEYS = {
  colorScheme: "asnack.pref.colorScheme",
} as const;

export type PreferenceKey = (typeof PREFERENCE_KEYS)[keyof typeof PREFERENCE_KEYS];

export const preferences = {
  async get(key: PreferenceKey): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null; // preferensi bukan data kritis — gagal baca cukup pakai default
    }
  },
  async set(key: PreferenceKey, value: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      /* abaikan: preferensi gagal disimpan tidak boleh menggagalkan aksi user */
    }
  },
  async remove(key: PreferenceKey): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      /* abaikan */
    }
  },
};
