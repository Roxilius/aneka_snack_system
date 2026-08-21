import { LogoutButton, useAuthStore } from "@/src/features/auth";
import { ProfileScreen } from "@/src/features/profile";

/**
 * Satu-satunya route yang BUKAN re-export polos, dan sengaja begitu: layar Profil
 * memajang identitas pengguna (`features/auth`) di dalam layar milik `features/profile`,
 * sedangkan fitur dilarang saling impor. Perakitannya karena itu naik ke lapisan `app` —
 * pola `logoutSlot` yang sama dipakai `AppShell` di web.
 *
 * Isinya tetap TIPIS: tidak ada logika di sini, hanya penyambungan.
 */
export default function ProfileRoute() {
  const user = useAuthStore((s) => s.user);
  return <ProfileScreen user={user} logoutSlot={<LogoutButton />} />;
}
