import { forwardRef, useState } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";
import { Text, useUkuranTeks } from "./Text";

/**
 * Input rnr-style dengan label, ikon depan, dan aksi kanan opsional
 * (mis. tombol lihat/sembunyikan password). Tinggi 52px = target sentuh aman.
 *
 * **Banyak baris lewat `multiline` milik React Native, bukan prop baru.** Prop itu sudah ikut
 * `TextInputProps` dan selama ini diteruskan diam-diam ke `TextInput` — tapi kotak di luarnya
 * bertinggi MATI (`h-13`), sehingga kalimat panjang menggulir mendatar alih-alih turun ke baris
 * berikutnya. Yang terlihat pemanggil adalah prop yang diterima TypeScript lalu tidak
 * mengerjakan apa pun. Karena itu ia sekarang ditangani sungguhan di sini; menambah nama lain
 * (`textarea`, `banyakBaris`) hanya menyisakan `multiline` yang tetap bisa diketik dan tetap
 * tidak bekerja.
 */
const IKON = 18;

interface InputProps extends TextInputProps {
  label?: string;
  icon?: keyof typeof Feather.glyphMap;
  error?: string | null;
  containerClassName?: string;
  /** Aktifkan tombol mata; komponen mengurus state `secureTextEntry` sendiri. */
  password?: boolean;
  /**
   * Tinggi kotak saat masih kosong, dalam BARIS. Hanya berlaku bersama `multiline`.
   *
   * Bakunya 3: kotak setinggi satu baris tidak terlihat berbeda dari isian biasa, sehingga
   * tak ada yang tahu kalimat panjang boleh ditulis di sana — dan contoh di `placeholder`
   * ("mis. Kardus A-01 basah, isinya kurang 2 pcs") sudah memakan dua baris di layar sempit.
   */
  barisMin?: number;
  /**
   * Batas tumbuh sebelum isinya menggulir DI DALAM kotak. Hanya berlaku bersama `multiline`.
   *
   * Bakunya 6, dan batasnya memang harus ada: kotak yang tumbuh tanpa henti mendorong tombol
   * kirim keluar layar justru ketika papan ketik sedang naik — sales berhenti di depan kotak
   * yang tak punya tombol.
   */
  barisMaks?: number;
}

export const Input = forwardRef<TextInput, InputProps>(function Input(
  {
    label,
    icon,
    error,
    password,
    containerClassName,
    className,
    multiline,
    barisMin = 3,
    barisMaks = 6,
    style,
    ...props
  },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);
  // Teks yang DIKETIK ikut setelan Ukuran teks — lihat `useUkuranTeks`.
  const ukuran = useUkuranTeks("base");

  /*
   * Tinggi dihitung dari `lineHeight` yang SEDANG berlaku, bukan dari konstanta piksel:
   * angkanya bergeser mengikuti setelan "Ukuran teks", dan kotak "3 baris" yang dipatok
   * piksel akan memuat dua baris pada mode Besar.
   *
   * `numberOfLines` sengaja TIDAK dipakai untuk ini — di Android ia memotong tinggi kotak
   * secara mati (persis cacat yang sedang diperbaiki), dan di iOS ia tak berpengaruh sama
   * sekali, jadi satu prop yang sama menghasilkan dua layar yang berbeda.
   */
  const gayaBanyakBaris = multiline
    ? {
        minHeight: barisMin * ukuran.lineHeight,
        maxHeight: barisMaks * ukuran.lineHeight,
        // Teks rata ATAS. Tanpa ini Android menaruh baris pertama di tengah kotak yang
        // tinggi, sehingga kotak kosong terlihat seperti isian sejajar yang melenceng.
        textAlignVertical: "top" as const,
        // Padding bawaan `TextInput` berbeda antara iOS dan Android; dinolkan supaya baris
        // pertama benar-benar mulai di tepi atas dan sejajar dengan ikon di sebelahnya.
        paddingTop: 0,
        paddingBottom: 0,
      }
    : null;

  return (
    <View className={cn("gap-1.5", containerClassName)}>
      {label ? (
        <Text size="sm" className="font-semibold text-foreground">
          {label}
        </Text>
      ) : null}
      <View
        className={cn(
          "flex-row rounded-md border bg-card px-4",
          // Satu baris: tinggi tetap + isi di tengah, persis seperti sebelumnya.
          // Banyak baris: tinggi mengikuti isi, isi menempel ke ATAS — `items-center` akan
          // menaruh baris pertama di tengah kotak yang tinggi.
          multiline ? "items-start py-3" : "h-13 items-center",
          focused ? "border-primary" : "border-input",
          error && "border-danger",
        )}
        // `minHeight`, bukan `height`: isian ikut setelan Ukuran teks, dan kotak berukuran
        // mati akan memotong huruf yang justru sedang diketik. 52px juga menjaga target
        // sentuh tetap di atas ambang 44px pada kedua bentuk.
        style={{ minHeight: 52 }}
      >
        {icon ? (
          <Feather
            name={icon}
            size={IKON}
            className="mr-3 text-decor"
            // Ikon disejajarkan dengan BARIS PERTAMA, bukan dengan tengah kotak: pada kotak
            // banyak baris `items-start` menempelkannya ke tepi atas, dan selisih tinggi
            // ikon terhadap tinggi baris membuatnya terbaca melenceng ke atas.
            style={multiline ? { marginTop: (ukuran.lineHeight - IKON) / 2 } : undefined}
          />
        ) : null}
        {/* `{...props}` disebar PALING DEPAN, bukan paling belakang seperti sebelumnya: yang
            di bawah ini adalah prop yang komponen ini kelola sendiri (fokus, gaya, banyak
            baris), dan menyebarnya belakangan membuat pemanggil yang mengoper `onFocus`
            mematikan bingkai fokus tanpa satu pun tanda. */}
        <TextInput
          {...props}
          ref={ref}
          style={[ukuran, gayaBanyakBaris, style]}
          className={cn("flex-1 text-foreground", className)}
          placeholderClassName="text-decor"
          multiline={multiline}
          // Enter menyisipkan BARIS BARU dan tidak menutup papan ketik. Ini memang perilaku
          // baku RN untuk `multiline`, tapi ditulis eksplisit karena diam-diam bergantung
          // pada `returnKeyType` yang boleh diisi pemanggil.
          submitBehavior={multiline ? "newline" : props.submitBehavior}
          secureTextEntry={password ? !reveal : props.secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
        />
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={reveal ? "Sembunyikan password" : "Tampilkan password"}
            hitSlop={10}
            onPress={() => setReveal((v) => !v)}
            className="ml-2 h-10 w-11 items-center justify-center rounded-sm bg-muted"
          >
            <Feather name={reveal ? "eye-off" : "eye"} size={19} className="text-muted-foreground" />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text size="xs" className="text-danger-strong">
          {error}
        </Text>
      ) : null}
    </View>
  );
});
