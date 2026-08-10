import { Tabs } from "expo-router";
import { LogoutButton } from "@/src/features/auth";

// Render prop header — didefinisikan di luar agar tidak dibuat ulang tiap render.
const headerRight = () => <LogoutButton />;

// Shell tab = lapisan app → boleh mengomposisi lintas feature (screen tidak boleh).
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: true, headerRight }}>
      <Tabs.Screen name="index" options={{ title: "Produk" }} />
      <Tabs.Screen name="sync" options={{ title: "Sinkron" }} />
    </Tabs>
  );
}
