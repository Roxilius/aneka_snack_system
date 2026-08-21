import { Pressable, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Text, useUkuranTeks } from "./Text";

/**
 * Isian JUMLAH dengan tombol −/+ di kedua sisinya.
 *
 * **Kenapa bukan isian angka polos.** Sales mengisi ini sambil berdiri di depan van, satu
 * tangan memegang ponsel. Perubahan yang paling sering ia lakukan bukan mengetik angka baru
 * melainkan menambah atau mengurangi satu-dua kemasan dari angka yang sudah ada — dan untuk
 * itu papan ketik numerik menuntut tiga langkah (fokus, hapus, ketik ulang) di tempat yang
 * paling tidak nyaman untuk mengetik.
 *
 * **Mengetik tetap bisa**, dan itu bukan kompromi: menaikkan 200 pcs dengan tombol adalah
 * dua ratus ketukan. Steppernya untuk penyesuaian kecil, papan ketik untuk lompatan besar.
 *
 * **Nilainya STRING, bukan number.** Isian yang dikosongkan pengguna harus boleh kosong
 * selagi diketik — `0` yang muncul sendiri begitu isian dihapus membuat angka yang sedang
 * diketik ulang berubah di tengah jalan, dan itulah cara paling mudah mengirim jumlah yang
 * salah. Pemanggil yang memutuskan apa arti string kosong saat disimpan.
 *
 * **Batas bawah nol, tanpa batas atas.** Jumlah negatif tidak punya arti di dokumen mana
 * pun di aplikasi ini; batas atasnya milik pemanggil — van punya isi, gudang punya saldo,
 * dan keduanya tahu angkanya sedangkan komponen ini tidak.
 */
export function StepperJumlah({
  nilai,
  onUbah,
  satuan = "pcs",
  langkah = 1,
  maks,
  accessibilityLabel = "Jumlah",
}: {
  nilai: string;
  onUbah: (nilai: string) => void;
  satuan?: string;
  /** Loncatan tiap ketuk. Kemasan besar boleh memakai kelipatan isinya. */
  langkah?: number;
  /** Batas atas bila pemanggilnya memang tahu (mis. sisa di van). */
  maks?: number;
  accessibilityLabel?: string;
}) {
  const ukuran = useUkuranTeks("xl");
  const angka = Number(nilai);
  const sekarang = Number.isFinite(angka) && angka > 0 ? Math.floor(angka) : 0;

  const setel = (baru: number) => {
    const dibatasi = Math.max(0, maks !== undefined ? Math.min(baru, maks) : baru);
    onUbah(String(dibatasi));
  };

  const bolehTambah = maks === undefined || sekarang < maks;

  return (
    <View className="flex-row items-center gap-2">
      <TombolLangkah
        icon="minus"
        aktif={sekarang > 0}
        accessibilityLabel={`Kurangi ${accessibilityLabel}`}
        onPress={() => setel(sekarang - langkah)}
      />

      {/* `minHeight`: angka ikut setelan Ukuran teks, dan kotak berukuran mati akan
          memotong angka yang justru sedang diketik. */}
      <View
        style={{ minHeight: 44 }}
        className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-input bg-card px-3 py-2.5"
      >
        {/*
          `TextInput` mentah, bukan `Input`: yang di sana membawa label dan ikonnya sendiri,
          sedangkan di sini bingkainya milik stepper. Ukurannya tetap IKUT setelan Ukuran
          teks lewat `useUkuranTeks` — angka yang diketik sales adalah justru teks yang
          paling ingin dibaca orang yang menyalakan setelan itu.
        */}
        <TextInput
          accessibilityLabel={accessibilityLabel}
          keyboardType="number-pad"
          inputMode="numeric"
          selectTextOnFocus
          value={nilai}
          onChangeText={(teks) => onUbah(teks.replace(/[^0-9]/g, ""))}
          placeholder="0"
          style={ukuran}
          className="min-w-12 text-center font-bold text-foreground"
          placeholderClassName="text-muted-foreground"
        />
        <Text size="xs" className="text-muted-foreground">
          {satuan}
        </Text>
      </View>

      <TombolLangkah
        icon="plus"
        aktif={bolehTambah}
        accessibilityLabel={`Tambah ${accessibilityLabel}`}
        onPress={() => setel(sekarang + langkah)}
      />
    </View>
  );
}

/**
 * Tombol langkah berukuran 44×44 — batas sentuh terkecil yang masih bisa dikenai jempol
 * tanpa melihat. Yang lebih kecil memaksa sales berhenti berjalan untuk membidik.
 *
 * Saat tidak aktif ia tetap DIRENDER, hanya diredupkan: tombol yang hilang membuat lebar
 * barisnya berubah-ubah, dan tata letak yang bergeser sendiri saat angka menyentuh nol
 * terbaca sebagai aplikasi yang berkedip.
 */
function TombolLangkah({
  icon,
  aktif,
  onPress,
  accessibilityLabel,
}: {
  icon: "minus" | "plus";
  aktif: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !aktif }}
      disabled={!aktif}
      onPress={onPress}
      style={{ width: 44, height: 44 }}
      className={`items-center justify-center rounded-xl border border-border ${
        aktif ? "bg-muted" : "bg-muted opacity-40"
      }`}
    >
      <Feather name={icon} size={18} className="text-foreground" />
    </Pressable>
  );
}
