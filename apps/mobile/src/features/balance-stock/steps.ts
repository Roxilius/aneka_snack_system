import { useEffect, type Dispatch, type SetStateAction } from "react";
import { useNavigation } from "expo-router";

/**
 * Dua langkah dalam SATU route: isian, lalu ringkasan yang diperiksa sebelum dikirim.
 *
 * <b>Kenapa bukan dua route.</b> Syarat pemilik proyek: menekan kembali dari ringkasan harus
 * memunculkan form beserta SELURUH isian yang tadi diketik. Route kedua berarti hitungan rak
 * dititipkan lewat parameter URL atau store — dan keduanya menjadikan "kembali" sebuah
 * pemulihan yang bisa gagal. Di layar ini akibatnya lebih mahal daripada di mana pun:
 * hitungan yang hilang harus diulang dengan menghitung ulang rak toko orang, dan yang paling
 * mungkin dilakukan sales yang buru-buru adalah mengetik ulang dari ingatan.
 *
 * <b>Kenapa tombol kembali dicegat.</b> Bagi navigator, layar ini tetap SATU layar. Tanpa
 * pencegatan, kembali dari ringkasan keluar dari Balance stock sama sekali — tepat pada
 * gerakan yang di layar mana pun berarti "mundur satu langkah".
 *
 * Salinan berkas yang sama ada di `features/slip`: `features/*` dilarang saling impor, dan
 * turunnya ke `shared/lib` menuntut perubahan di luar kedua fitur ini.
 */
export type FormStep = "form" | "review";

/**
 * Membelokkan tombol kembali (header, tombol perangkat, geser dari tepi) menjadi "mundur ke
 * langkah isian" selama `active`.
 *
 * `beforeRemove` menangkap KETIGANYA sekaligus, termasuk `HeaderBack` yang memanggil
 * `router.back()` — ia peristiwa pada tingkat aksi navigasi, bukan pada tombolnya, jadi tak
 * ada satu pun jalan keluar yang perlu diingat sendiri-sendiri di layar.
 *
 * `active` sengaja sebuah boolean dan bukan `step === "review"` yang dihitung di dalam:
 * pemanggilnya wajib bisa MEMATIKAN pencegatan setelah kiriman berhasil. Layar sukses masih
 * memegang `step` bernilai `"review"`, dan pencegatan yang ikut hidup di sana mengurung sales
 * di halaman konfirmasi hitungan yang sudah tersimpan.
 */
export function useStepBack(active: boolean, setStep: Dispatch<SetStateAction<FormStep>>): void {
  const navigation = useNavigation();

  useEffect(() => {
    if (!active) return;
    return navigation.addListener("beforeRemove", (event) => {
      event.preventDefault();
      setStep("form");
    });
  }, [navigation, active, setStep]);
}
