import { Pressable, View } from "react-native";
import type { StockCondition } from "@anekasnack/types";
import {
  KETERANGAN_KONDISI,
  LABEL_KONDISI,
  URUTAN_KONDISI,
} from "@/src/shared/lib/stock-condition";
import { Text } from "@/src/shared/ui/Text";

/**
 * Pemilih kondisi milik SATU BARIS isian.
 *
 * <b>Pindah dari `features/titip/components` ke sini 29 Agu 2026</b>, saat layar Tukar barang
 * membutuhkan pemilih yang sama. `features/*` dilarang saling impor, dan komponen ini tak
 * menyentuh `db/` sama sekali — ia hanya membaca katalog kondisi di `shared/lib` — sehingga
 * `shared/ui` memang rumahnya, bukan salinan kedua di fitur kedua.
 *
 * Kalimat di bawah ditulis untuk penitipan dan tetap berlaku apa adanya di tukar barang:
 * yang dijelaskannya adalah sifat KONDISI, bukan sifat dokumennya.
 *
 * **Kondisi adalah sifat kemasan, bukan sifat penitipan.** Satu penitipan yang lazim di
 * lapangan memuat campuran — lima kardus bagus yang dititipkan karena van penuh, dua
 * kardus rusak yang justru mau dikeluarkan dari van di loket yang sama. Selama pemilihnya
 * berdiri di form dan berlaku untuk semua baris yang ditambahkan sesudahnya, penitipan
 * campuran hanya bisa dicatat sebagai dua dokumen, atau — yang lebih sering terjadi —
 * dicatat salah dalam satu dokumen tanpa ada yang menyadarinya.
 *
 * **Bisa diubah setelah barisnya ada**, dan itu syaratnya: kondisi yang hanya bisa
 * ditetapkan saat baris lahir menuntut pengguna menghapus lalu memilih ulang produknya
 * hanya untuk memperbaiki satu ketukan yang salah — beserta label kemasan dan jumlah yang
 * sudah terlanjur diisi.
 *
 * **Terlihat untuk SEMUA kondisi, termasuk `GOOD`** — berbeda dari daftar titipan yang
 * hanya memajang kondisi bila ia menuntut perhatian. Di daftar, chip adalah keterangan;
 * di sini ia kendali, dan kendali yang menghilang saat nilainya baku membuat baris `GOOD`
 * terbaca seperti baris yang kondisinya tidak bisa diubah sama sekali.
 *
 * Labelnya diambil dari `shared/lib/stock-condition` — satu-satunya tempat arti ketiga
 * kondisi ditulis, termasuk kenyataan bahwa `OBBF` masih LAYAK JUAL.
 */
export function PemilihKondisi({
  nilai,
  onUbah,
  untuk,
}: {
  nilai: StockCondition;
  onUbah: (kondisi: StockCondition) => void;
  /** Nama kemasan/produk barisnya — masuk ke label aksesibilitas supaya pembaca layar
   *  tahu kondisi MILIK SIAPA yang sedang diubah, bukan sekadar "Bagus" tiga kali. */
  untuk: string;
}) {
  return (
    <View className="gap-1.5">
      <View className="flex-row gap-2">
        {URUTAN_KONDISI.map((k) => {
          const terpilih = k === nilai;
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityState={{ selected: terpilih }}
              accessibilityLabel={`Kondisi ${untuk}: ${LABEL_KONDISI[k]} — ${KETERANGAN_KONDISI[k]}`}
              onPress={() => onUbah(k)}
              // Tinggi sentuh dipaksa, bukan diserahkan pada padding: label ketiganya
              // berbeda panjang, dan yang terpendek akan menghasilkan target di bawah 44px.
              style={{ minHeight: 44 }}
              className={`flex-1 items-center justify-center rounded-xl px-2 py-2 ${
                terpilih ? "bg-primary" : "bg-muted"
              }`}
            >
              <Text
                size="xs"
                className={`text-center font-semibold ${
                  terpilih ? "text-primary-foreground" : "text-foreground"
                }`}
              >
                {LABEL_KONDISI[k]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {/* Akibatnya disebut hanya bila ia menuntut sesuatu. "Layak jual" di bawah setiap
          baris bagus membuat "Tidak boleh dijual" — satu-satunya yang mengubah keputusan
          — tenggelam di antara kalimat yang tidak meminta apa pun. */}
      {nilai !== "GOOD" ? (
        <Text
          size="xs"
          className={nilai === "SPOILED" ? "text-danger-strong" : "text-warning-strong"}
        >
          {KETERANGAN_KONDISI[nilai]}
        </Text>
      ) : null}
    </View>
  );
}
