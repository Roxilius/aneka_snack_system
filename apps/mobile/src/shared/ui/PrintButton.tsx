import { useState } from "react";
import { Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ConfirmDialog } from "./ConfirmDialog";

/**
 * Ikon CETAK pada layar ringkasan dokumen — untuk sekarang mengaku belum bisa mencetak.
 *
 * <b>Kenapa dipasang sebelum pencetakannya ada.</b> Ia yang membuat langkah RINGKASAN punya
 * alasan berdiri sendiri sesudah dokumennya terbit: sales menahan diri di layar itu justru
 * untuk menyerahkan kertas kepada pemilik toko. Tanpa ikonnya, layar ringkasan sesudah kirim
 * hanya terbaca sebagai layar yang belum sempat ditutup.
 *
 * <b>Kenapa mengaku, bukan disembunyikan.</b> Fitur yang absen tak bisa dibedakan dari fitur
 * yang belum ditemukan — sales akan mencarinya di setiap layar, lalu menyimpulkan aplikasinya
 * rusak. Dialog yang menyebut "masih dalam tahap pengembangan" menghentikan pencarian itu
 * dalam satu ketukan. Aturan yang sama dipakai pil roadmap `takBerlaku` pada modul yang belum
 * dibangun.
 *
 * Ia hidup di `shared/ui` karena DUA fitur memakainya (ringkasan slip dan ringkasan balance),
 * dan `features/*` dilarang saling impor. Yang dibutuhkannya cuma `ConfirmDialog` — tidak satu
 * pun fitur, tidak satu pun DAO.
 */
export function PrintButton({
  /**
   * Nama dokumennya, dipakai di label aksesibilitas dan kalimat dialog — "Cetak stock in
   * slip", bukan "Cetak". Layar ringkasan berikutnya akan memajang ikon yang sama, dan ikon
   * yang tak menyebut apa yang dicetak menuntut pembaca layar menebak dari konteks.
   */
  dokumen,
}: {
  dokumen: string;
}) {
  const [terbuka, setTerbuka] = useState(false);
  const tutup = () => setTerbuka(false);

  return (
    <>
      {/*
        `Pressable` polos, bukan `Button`: ia berdiri di slot aksi `SectionTitle` yang sempit,
        dan tombol berlabel di sana memepet judulnya sampai membungkus dua baris. Padding-nya
        mengejar sasaran sentuh 44 px meski ikonnya 18 px.
      */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Cetak ${dokumen}`}
        onPress={() => setTerbuka(true)}
        className="rounded-full border border-border bg-card p-2.5 active:opacity-70"
      >
        <Feather name="printer" size={18} className="text-primary" />
      </Pressable>

      {/*
        `hideCancel`: sheet ini memberi tahu, tidak menanyakan. "Batal" di sebelah "Mengerti"
        menawarkan pilihan yang tidak ada. Ketiga jalan keluar lain (seret, ketuk latar,
        tombol kembali) menuju `onBatal`, jadi keduanya diisi penutup yang sama.
      */}
      <ConfirmDialog
        visible={terbuka}
        judul="Cetak belum tersedia"
        pesan={`Pencetakan ${dokumen} masih dalam tahap pengembangan. Dokumennya sudah tersimpan di perangkat dan tetap bisa dibuka dari layar ini kapan saja, jadi tidak ada yang hilang selama menunggu.`}
        labelKonfirmasi="Mengerti"
        hideCancel
        onKonfirmasi={tutup}
        onBatal={tutup}
      />
    </>
  );
}
