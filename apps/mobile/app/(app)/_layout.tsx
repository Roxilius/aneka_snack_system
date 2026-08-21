import { Redirect, Stack } from "expo-router";
import { useAuthStore } from "@/src/features/auth";
import { usePendingOutbox } from "@/src/features/sync";
import { useOnline } from "@/src/shared/hooks/use-online";
import { useAutoSyncEnabled } from "@/src/shared/settings/auto-sync";
import { OfflineBar } from "@/src/shared/ui/OfflineBar";
import { useAutoSync } from "@/src/sync/hooks";

/**
 * Grup auth-guarded: tanpa sesi → redirect login.
 *
 * Sync otomatis dinyalakan hanya bila KEDUANYA benar: ada sesi, dan pengguna belum
 * mematikannya di Profil → Setelan. Gerbangnya sengaja dirakit DI SINI, bukan
 * disembunyikan di dalam `useAutoSync`: `src/sync` tidak seharusnya tahu ada setelan yang
 * mengendalikannya, dan yang membaca berkas ini harus bisa melihat kedua syaratnya
 * sekaligus. Mematikannya tidak menghentikan pencatatan — outbox tetap terisi, hanya
 * pengirimannya yang menunggu tombol Sinkron di tab Sinkron.
 *
 * **Bilah offline juga dirakit di sini, dan hanya di sini.** Ia membungkus SELURUH
 * navigator di bawah `(app)`, sehingga satu-satunya layar yang tidak memilikinya adalah
 * Masuk — yang memang tak punya data cache untuk dijelaskan. Komposisinya lapisan app:
 * keadaan jaringan dari `shared/hooks`, jumlah antrean dari `features/sync`, tampilannya
 * dari `shared/ui`. Tak satu pun dari ketiganya boleh mengenal dua lainnya.
 */
export default function AppLayout() {
  const status = useAuthStore((s) => s.status);
  const autoSync = useAutoSyncEnabled();
  const { online } = useOnline();
  const antre = usePendingOutbox();

  useAutoSync(status === "authenticated" && autoSync);

  if (status !== "authenticated") return <Redirect href="/(auth)/login" />;
  return (
    <OfflineBar online={online} antre={antre.length}>
      <Stack screenOptions={{ headerShown: false }} />
    </OfflineBar>
  );
}
