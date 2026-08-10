import { Redirect, Stack } from "expo-router";
import { useAuthStore } from "@/src/features/auth";
import { useAutoSync } from "@/src/sync/hooks";

// Grup auth-guarded: tanpa sesi → redirect login. Auto-sync saat online (real mode).
export default function AppLayout() {
  const status = useAuthStore((s) => s.status);
  useAutoSync(status === "authenticated");

  if (status !== "authenticated") return <Redirect href="/(auth)/login" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
