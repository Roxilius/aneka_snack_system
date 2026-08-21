import { useMemo, type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { formatNumber } from "@anekasnack/format";
import { Text } from "./Text";

/**
 * Bilah "tidak ada jaringan" — dipasang SEKALI di `app/(app)/_layout.tsx` sehingga berlaku
 * untuk seluruh tab dan seluruh stack di bawahnya.
 *
 * Empat keputusan yang membentuknya:
 *
 * 1. **Hanya muncul saat OFFLINE.** Bilah yang selalu ada saat online berubah menjadi
 *    hiasan yang dilewati mata dalam sehari, dan begitu ia benar-benar berubah tak ada yang
 *    memperhatikannya. Yang perlu diketahui sales adalah saat sinyal HILANG — sejak detik
 *    itu setiap angka di layar berasal dari salinan di perangkat, bukan dari server.
 * 2. **Kalimatnya menyebut AKIBAT, bukan keadaan.** "Offline" tidak memberitahu apa pun
 *    yang bisa ditindaklanjuti; "yang tampil tersimpan di perangkat, mutasi terkirim saat
 *    sinyal kembali" memberitahu bahwa tidak ada yang perlu diulang dan tidak ada yang
 *    hilang. Bila ada antrean, jumlahnya ikut disebut — justru saat sinyal mati angka itu
 *    yang paling ditanyakan.
 * 3. **Ia memakan sisipan atas, lalu MENIADAKANNYA untuk navigator di bawahnya.** Header
 *    react-navigation memberi padding atasnya sendiri dari `SafeAreaInsetsContext`, dan
 *    navigator bersarang memakai nilai dari provider ROOT (lihat `SafeAreaProviderCompat`:
 *    ia sengaja tidak mengukur ulang). Tanpa penggantian ini, poni akan dihitung dua kali
 *    dan header melompat turun setiap kali sinyal putus. Sisipan kiri/kanan/bawah tetap
 *    apa adanya — `Screen` masih membutuhkannya di lanskap.
 * 4. **Ia MENDORONG isi, bukan menutupinya.** Bilah melayang di atas konten akan menutup
 *    baris pertama daftar tepat pada layar yang sedang dibaca.
 *
 * Selaras dengan kartu "Terhubung / Tidak ada jaringan" di tab Sinkron: keduanya membaca
 * `useOnline()` yang sama, jadi keduanya mustahil berselisih. Yang di sini berumur pendek
 * dan sekilas; yang di tab Sinkron adalah jawaban lengkap berikut tombolnya.
 */
export function OfflineBar({
  online,
  antre,
  children,
}: {
  online: boolean;
  /** Mutasi yang menunggu terkirim (`outboxDao`), dirakit di lapisan app. */
  antre: number;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();

  const insetsNavigator = useMemo(
    () => (online ? insets : { ...insets, top: 0 }),
    [online, insets],
  );

  return (
    <View className="flex-1 bg-background">
      {online ? null : <Bilah antre={antre} paddingTop={insets.top} />}
      <SafeAreaInsetsContext.Provider value={insetsNavigator}>
        {children}
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

function Bilah({ antre, paddingTop }: { antre: number; paddingTop: number }) {
  const pesan =
    antre > 0
      ? `Tidak ada jaringan. Yang tampil tersimpan di perangkat; ${formatNumber(antre)} mutasi menunggu dan terkirim sendiri saat sinyal kembali.`
      : "Tidak ada jaringan. Yang tampil tersimpan di perangkat; apa pun yang Anda catat ikut menunggu sampai sinyal kembali.";

  return (
    <View
      accessibilityLiveRegion="polite"
      className="border-warning/40 border-b bg-warning-soft"
      style={{ paddingTop }}
    >
      <View className="w-full max-w-3xl flex-row items-center gap-2.5 self-center px-4 py-2">
        <Feather name="wifi-off" size={15} className="text-warning-strong" />
        <Text size="xs" className="flex-1 text-warning-strong">
          {pesan}
        </Text>
      </View>
    </View>
  );
}
