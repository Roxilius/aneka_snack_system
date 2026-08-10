import * as SecureStore from "expo-secure-store";

/** Kunci token di secure-store (§5.2 mobile). */
export const STORAGE_KEYS = {
  accessToken: "asnack.accessToken",
  refreshToken: "asnack.refreshToken",
  userId: "asnack.userId",
  /** Email login terakhir — dipakai layar Login agar Sales hanya mengisi password. */
  lastEmail: "asnack.lastEmail",
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

/** Wrapper tipis expo-secure-store (titik isolasi penyimpanan token aman). */
export const secureStorage = {
  async get(key: StorageKey): Promise<string | null> {
    return SecureStore.getItemAsync(key);
  },
  async set(key: StorageKey, value: string): Promise<void> {
    await SecureStore.setItemAsync(key, value);
  },
  async remove(key: StorageKey): Promise<void> {
    await SecureStore.deleteItemAsync(key);
  },
  /**
   * Bersihkan sesi. `lastEmail` SENGAJA dipertahankan supaya setelah logout Sales
   * tinggal mengisi password (bukan data sensitif — hanya identitas login terakhir).
   */
  async clearAll(): Promise<void> {
    const keys = Object.values(STORAGE_KEYS).filter((k) => k !== STORAGE_KEYS.lastEmail);
    await Promise.all(keys.map((k) => SecureStore.deleteItemAsync(k)));
  },
};
