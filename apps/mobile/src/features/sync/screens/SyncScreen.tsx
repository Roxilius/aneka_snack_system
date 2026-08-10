import { useState } from "react";
import { View, Text } from "react-native";
import { runSync } from "@/src/sync/engine";
import { usePendingOutboxCount } from "@/src/sync/hooks";
import { env } from "@/src/config/env";
import { Button } from "@/src/shared/ui/Button";

/**
 * Layar Sinkronisasi (UI netral): status outbox reaktif + sync manual.
 * Membuktikan outbox + engine ter-wire. Tombol keluar ada di shell tab
 * (lapisan app) — screen tidak boleh mengimpor feature lain.
 */
export function SyncScreen() {
  const pending = usePendingOutboxCount();
  const [syncing, setSyncing] = useState(false);

  return (
    <View className="flex-1 gap-4 bg-background p-6">
      <Text className="text-lg font-semibold text-foreground">Sinkronisasi</Text>
      <Text className="text-sm text-muted-foreground">
        Mode: {env.useMock ? "MOCK (offline)" : "ONLINE (Spring Boot)"}
      </Text>
      <Text className="text-sm text-foreground">Antrian belum terkirim: {pending}</Text>
      <Button
        label={syncing ? "Menyinkron…" : "Sinkron sekarang"}
        disabled={syncing}
        onPress={async () => {
          setSyncing(true);
          try {
            await runSync();
          } finally {
            setSyncing(false);
          }
        }}
      />
    </View>
  );
}
