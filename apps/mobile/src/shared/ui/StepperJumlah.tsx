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
  ringkas = false,
}: {
  nilai: string;
  onUbah: (nilai: string) => void;
  satuan?: string;
  /** Loncatan tiap ketuk. Kemasan besar boleh memakai kelipatan isinya. */
  langkah?: number;
  /** Batas atas bila pemanggilnya memang tahu (mis. sisa di van). */
  maks?: number;
  accessibilityLabel?: string;
  /**
   * Varian sempit untuk stepper yang berdiri BERDAMPINGAN dalam satu baris (22 Agu 2026).
   *
   * Lahir dari layar Balance stock, satu-satunya yang punya TIGA jumlah per produk (bagus /
   * dekat exp / rusak). Bentuk penuh menuntut 44+44 px tombol di kiri-kanan setiap kotak,
   * dan tiga di antaranya pada ponsel 320 px menyisakan kotak angka lebih sempit daripada
   * angka yang harus dibacanya. Menumpuknya vertikal juga bukan jawaban di sana: kartu
   * produk membengkak, dan slip berisi delapan produk jadi layar yang harus digulung jauh
   * hanya untuk memeriksa satu hitungan.
   *
   * Yang DIPERKECIL hanya tombolnya (44 → 32) dan jaraknya; kotak angkanya tidak — ia justru
   * bagian yang dibaca, dan satuan disembunyikan karena label di atas ketiga kolom sudah
   * mengatakan hal yang sama tiga kali. Sasaran sentuh 32 px di bawah anjuran 44 px, dan itu
   * diterima sadar HANYA untuk penyesuaian satu-dua angka; mengetik langsung tetap tersedia
   * dan tetap jalan yang lebih cepat untuk lompatan besar.
   */
  ringkas?: boolean;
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
    <View className={ringkas ? "flex-row items-center gap-1" : "flex-row items-center gap-2"}>
      <TombolLangkah
        icon="minus"
        ringkas={ringkas}
        aktif={sekarang > 0}
        accessibilityLabel={`Kurangi ${accessibilityLabel}`}
        onPress={() => setel(sekarang - langkah)}
      />

      {/* `minHeight`: angka ikut setelan Ukuran teks, dan kotak berukuran mati akan
          memotong angka yang justru sedang diketik. */}
      <View
        style={{ minHeight: ringkas ? 40 : 44 }}
        className={
          ringkas
            ? "flex-1 flex-row items-center justify-center rounded-xl border border-input bg-card px-1 py-1.5"
            : "flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-input bg-card px-3 py-2.5"
        }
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
        {/* Satuan disembunyikan di varian ringkas: label di atas ketiga kolom sudah
            menyebutnya, dan mengulangnya tiga kali memakan lebar yang justru dibutuhkan
            angkanya. */}
        {ringkas ? null : (
          <Text size="xs" className="text-muted-foreground">
            {satuan}
          </Text>
        )}
      </View>

      <TombolLangkah
        icon="plus"
        ringkas={ringkas}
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
  ringkas = false,
}: {
  icon: "minus" | "plus";
  aktif: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  ringkas?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !aktif }}
      disabled={!aktif}
      onPress={onPress}
      style={ringkas ? { width: 32, height: 40 } : { width: 44, height: 44 }}
      /*
       * `hitSlop` menambal sasaran sentuh varian ringkas: yang menyusut hanya piksel yang
       * TERLIHAT, sedangkan daerah yang menerima jempol tetap selebar aslinya. Tanpa ini,
       * tiga stepper berdampingan menjadi enam sasaran 32 px yang saling berdempetan —
       * dan yang salah tekan di sana mengubah jumlah barang yang ditagihkan.
       */
      hitSlop={ringkas ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined}
      className={`items-center justify-center rounded-xl border border-border ${
        aktif ? "bg-muted" : "bg-muted opacity-40"
      }`}
    >
      <Feather name={icon} size={ringkas ? 16 : 18} className="text-foreground" />
    </Pressable>
  );
}
