import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";
import { Input } from "./Input";
import { Text } from "./Text";

/**
 * Isian kuantitas dengan tombol −/+ di kedua sisinya.
 *
 * **Kenapa stepper, bukan isian polos.** Sales mengisi layar ini sambil BERDIRI, satu
 * tangan memegang kardus, di depan petugas loket atau pemilik toko. Perubahan yang paling
 * sering dilakukannya adalah menaikkan atau menurunkan satu-dua kemasan dari angka yang
 * sudah ada — bukan mengetik bilangan baru. Memaksanya membuka papan ketik, memindahkan
 * kursor, lalu menutup papan ketik untuk itu adalah tiga gerakan untuk satu angka.
 *
 * **Mengetik tetap terbuka**, dan itu bukan kompromi: pengisian pertama (60 pcs, 240 pcs)
 * memang selalu diketik, dan stepper yang menggantikan papan ketik akan menuntut enam puluh
 * ketukan. Keduanya ada karena keduanya dipakai pada saat yang berbeda.
 *
 * **Nilainya STRING, dan kosong BUKAN nol** — aturan yang sama dengan opname gudang di web.
 * Pada layar Ambil cargo dan Ambil titipan, baris yang dibiarkan kosong berarti "tidak
 * diambil sama sekali" dan memang disaring keluar sebelum dikirim; menjadikannya `0` secara
 * diam-diam akan mengubah arti isian yang belum disentuh. Karena itu `−` tidak menuliskan
 * apa pun pada isian yang masih kosong.
 *
 * **Ketukannya 52×52 px**, di atas ambang 44 px, dan setinggi persis kotak isian di
 * tengahnya. Tombol yang lebih pendek dari isiannya menyisakan pita kosong yang terlihat
 * seperti tombol yang melenceng.
 */
const TINGGI = 52;

export function IsianJumlah({
  label,
  nilai,
  onUbah,
  keterangan,
  langkah = 1,
  min = 0,
  maks,
  placeholder = "0",
}: {
  label: string;
  /** Nilai sebagai STRING. Kosong = belum diisi, dan itu berbeda dari nol. */
  nilai: string;
  onUbah: (berikutnya: string) => void;
  keterangan?: string;
  /** Kenaikan per ketukan. Baku 1 — satuannya pcs di seluruh layar lapangan. */
  langkah?: number;
  min?: number;
  /** Batas atas bila memang ada (mis. sisa titipan yang boleh diambil). */
  maks?: number;
  placeholder?: string;
}) {
  const kosong = nilai.trim() === "";
  const angka = kosong ? 0 : Number(nilai);
  const sah = Number.isInteger(angka);

  // Isian yang isinya belum terbaca sebagai bilangan (mis. sedang dikosongkan) tidak boleh
  // ditimpa oleh stepper: yang ditekan pengguna adalah "+1 dari yang saya lihat", dan
  // menebak nilai awalnya menuliskan angka yang tak pernah diketiknya.
  const bisaTurun = sah && !kosong && angka > min;
  const bisaNaik = sah && (maks === undefined || angka < maks);

  const geser = (arah: 1 | -1) => {
    if (!sah) return;
    const berikutnya = angka + arah * langkah;
    const dibatasi = Math.min(Math.max(berikutnya, min), maks ?? Number.MAX_SAFE_INTEGER);
    onUbah(String(dibatasi));
  };

  return (
    <View className="gap-1.5">
      {/* Label lewat `Text` ber-`size`, bukan lewat prop `label` milik `Input`: label di
          dalam `Input` memakai kelas `text-*` tetap (ia dipakai bersama layar Masuk yang
          dinyatakan tidak berubah), sedangkan label kuantitas di layar lapangan harus ikut
          setelan "Ukuran teks". */}
      <Text size="sm" className="font-semibold text-foreground">
        {label}
      </Text>

      <View className="flex-row items-center gap-2">
        <TombolLangkah
          icon="minus"
          accessibilityLabel={`Kurangi ${label}`}
          nonaktif={!bisaTurun}
          onPress={() => geser(-1)}
        />

        <Input
          containerClassName="flex-1"
          className="text-center"
          // `inputMode` (bukan `keyboardType`) — ia yang dibaca RN baru maupun web, dan
          // "numeric" memunculkan papan angka tanpa tombol simbol mata uang yang tak
          // pernah dipakai di sini.
          inputMode="numeric"
          placeholder={placeholder}
          value={nilai}
          // Hanya digit yang masuk. Sebelumnya huruf bisa diketik lalu ditolak belakangan
          // oleh pesan kesalahan — penolakan yang datang setelah tombol Tambah ditekan
          // membuat sales mengira barisnya yang salah, bukan ketikannya.
          onChangeText={(teks) => onUbah(teks.replace(/[^0-9]/g, ""))}
        />

        <TombolLangkah
          icon="plus"
          accessibilityLabel={`Tambah ${label}`}
          nonaktif={!bisaNaik}
          onPress={() => geser(1)}
        />
      </View>

      {keterangan ? (
        <Text size="xs" className="text-muted-foreground">
          {keterangan}
        </Text>
      ) : null}
    </View>
  );
}

function TombolLangkah({
  icon,
  accessibilityLabel,
  nonaktif,
  onPress,
}: {
  icon: "plus" | "minus";
  accessibilityLabel: string;
  nonaktif: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: nonaktif }}
      disabled={nonaktif}
      onPress={onPress}
      style={{ width: TINGGI, height: TINGGI }}
      className={cn(
        "items-center justify-center rounded-md border border-border bg-muted",
        nonaktif && "opacity-40",
      )}
    >
      <Feather name={icon} size={20} className="text-foreground" />
    </Pressable>
  );
}
