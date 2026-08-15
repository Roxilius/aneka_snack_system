import { Stack } from "expo-router";

/**
 * Stack pekerjaan lapangan, di bawah tab Trip.
 *
 * Header ditampilkan di sini (tab-nya sendiri tidak): keempat layar ini dimasuki dari satu
 * daftar, dan tanpa judul + tombol kembali sales kehilangan jejak sedang berada di mana.
 */
export default function TripStackLayout() {
  return <Stack screenOptions={{ headerShown: true, headerBackTitle: "Trip" }} />;
}
