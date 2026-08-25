import { useEffect, type Dispatch, type SetStateAction } from "react";
import { useNavigation } from "expo-router";

/**
 * Dua langkah dalam SATU route: isian, lalu ringkasan yang diperiksa sebelum dikirim.
 *
 * <b>Kenapa bukan dua route.</b> Syarat pemilik proyek: menekan kembali dari ringkasan harus
 * memunculkan form beserta SELURUH isian yang tadi diketik. Route kedua berarti nilainya
 * harus dititipkan lewat parameter URL atau store — dan keduanya menjadikan "kembali" sebuah
 * pemulihan yang bisa gagal, padahal yang dijanjikan layar adalah nilai yang tidak pernah
 * hilang. State langkah di dalam satu komponen membuat form-nya tidak pernah dilepas React,
 * jadi tak ada yang perlu dipulihkan.
 *
 * <b>Kenapa tombol kembali dicegat.</b> Konsekuensinya: bagi navigator, layar ini tetap SATU
 * layar. Tanpa pencegatan, kembali dari ringkasan keluar dari Stock in slip sama sekali —
 * dan seluruh isian yang barusan dikonfirmasi sales ikut hilang tepat pada gerakan yang di
 * layar mana pun berarti "mundur satu langkah".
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
 * di halaman konfirmasi dokumen yang sudah tersimpan.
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
