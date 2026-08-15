import { Tabs } from "expo-router";
import { LogoutButton } from "@/src/features/auth";

// Render prop header — didefinisikan di luar agar tidak dibuat ulang tiap render.
const headerRight = () => <LogoutButton />;

// Shell tab = lapisan app → boleh mengomposisi lintas feature (screen tidak boleh).
export default function TabsLayout() {
  return (
    // Tab "Trip" adalah PINTU MASUK, bukan layar sejajar: keempat pekerjaan lapangan
    // (biaya, top-up, cargo, titipan) hidup sebagai stack di bawahnya. Menjadikan
    // masing-masing tab tersendiri membuat bar tab tujuh kolom di layar 390px — dan
    // menyembunyikan fakta bahwa keempatnya hanya berarti dalam konteks satu trip.
    <Tabs screenOptions={{ headerShown: true, headerRight }}>
      <Tabs.Screen name="index" options={{ title: "Produk" }} />
      <Tabs.Screen name="trip" options={{ title: "Trip" }} />
      <Tabs.Screen name="sync" options={{ title: "Sinkron" }} />
    </Tabs>
  );
}
