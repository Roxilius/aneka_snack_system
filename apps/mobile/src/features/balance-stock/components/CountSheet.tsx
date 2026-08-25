import { formatCurrency, formatNumber } from "@anekasnack/format";
import { Button } from "@/src/shared/ui/Button";
import { ProductThumb } from "@/src/shared/ui/ProductThumb";
import { Sheet } from "@/src/shared/ui/Sheet";
import { StepperJumlah } from "@/src/shared/ui/StepperJumlah";
import { Text } from "@/src/shared/ui/Text";
import { View } from "react-native";
import type { RowValue } from "../types";

/**
 * Sheet penghitung SATU produk — ketiga kondisi diisi sekaligus, lalu ditegaskan.
 *
 * <b>Kenapa sheet per produk, bukan tiga isian di kartunya.</b> Bentuk sebelumnya menaruh
 * tiga stepper langsung di tiap kartu; slip berisi delapan produk lalu menjadi dua puluh
 * empat isian yang harus dilewati mata untuk sampai ke tombol simpan, dan tak ada satu titik
 * pun tempat sales bisa berkata "produk ini sudah beres". Sheet memberi tiap produk saat
 * pemeriksaannya sendiri, dan kartunya berubah menjadi RINGKASAN begitu ditegaskan — itulah
 * yang membuat "sudah dihitung" bisa terlihat sekilas pada daftar panjang.
 *
 * <b>Stoknya dipajang, dan itu yang paling sering ditanya sales sendiri.</b> Berapa yang
 * dititipkan (dari slip) menentukan batas atas retur; berapa yang ada di van menentukan
 * apakah masih ada barang untuk mengisi ulang setelah balance. Keduanya ditulis di atas
 * isian, bukan di bawah, sebab keduanya dibaca SEBELUM angkanya diketik.
 *
 * <b>Angka yang diketik disimpan sebagai DRAF sementara di dalam sheet</b> dan baru
 * dipindahkan ke daftar saat ditegaskan. Menutup sheet tanpa menegaskan meninggalkan produk
 * itu apa adanya — termasuk tetap "belum dihitung" bila memang belum. Bila perubahannya
 * langsung mengalir ke daftar, menutup sheet karena salah buka akan menandai produk sebagai
 * sudah dihitung tanpa ada yang menghitungnya.
 */
export function CountSheet({
  visible,
  productName,
  imageUrl,
  qtySlip,
  unitPrice,
  qtyVan,
  nilai,
  onUbah,
  onSimpan,
  onTutup,
}: {
  visible: boolean;
  productName: string;
  imageUrl?: string | null;
  /** Jumlah yang dititipkan menurut slip — batas atas retur yang wajar. */
  qtySlip: number;
  unitPrice: number;
  /** Sisa di van, atau `null` bila saldonya belum tersalin ke perangkat. */
  qtyVan: number | null;
  nilai: RowValue;
  onUbah: (nilai: RowValue) => void;
  onSimpan: () => void;
  onTutup: () => void;
}) {
  const kembali = toQty(nilai.good) + toQty(nilai.obbf) + toQty(nilai.spoiled);
  const lebih = kembali > qtySlip;

  return (
    <Sheet
      visible={visible}
      judul="Hitung stok"
      keterangan="Isi jumlah yang MASIH ADA di rak. Sisanya dihitung laku."
      onTutup={onTutup}
      aksi={
        <Button
          label="Simpan hitungan produk ini"
          iconLeft="check"
          onPress={onSimpan}
          /*
           * Tetap HIDUP walau jumlahnya melebihi isi slip — penolakannya dikatakan sebagai
           * kalimat di bawah, bukan sebagai tombol mati. Keadaan itu nyata di lapangan
           * (barang sisa kunjungan sebelumnya ikut di rak), dan tombol mati tanpa sebab
           * membuat sales mengira aplikasinya rusak alih-alih tahu jalan keluarnya.
           */
        />
      }
    >
      <View className="flex-row items-center gap-3 rounded-xl border border-border bg-muted p-3">
        <ProductThumb nama={productName} imageUrl={imageUrl} />
        <View className="flex-1 gap-0.5">
          <Text size="sm" className="font-semibold text-foreground">
            {productName}
          </Text>
          <Text size="xs" className="text-hint">
            Dititipkan {formatNumber(qtySlip)} pcs · {formatCurrency(unitPrice)}/pcs
          </Text>
          {/*
            Saldo van yang TIDAK diketahui ditulis apa adanya. Memajang "0 pcs" pada
            perangkat yang belum menyalin saldonya melaporkan van kosong kepada sales yang
            vannya penuh — dan itu keliru ke arah yang paling merugikan, sebab ia lalu tak
            mengisi ulang rak toko yang baru saja dikosongkannya.
          */}
          <Text size="xs" className="text-hint">
            {qtyVan === null
              ? "Stok van belum tersalin ke perangkat"
              : `Stok van ${formatNumber(qtyVan)} pcs`}
          </Text>
        </View>
      </View>

      <Text size="sm" className="font-semibold text-foreground">
        Barang yang kembali
      </Text>

      {/*
        `maks` sengaja TIDAK diisi qty slip. Menghentikan stepper di isi slip membuat keadaan
        "dikembalikan lebih banyak daripada yang dititipkan" mustahil dinyatakan — padahal
        justru keadaan itu yang memunculkan keterangan menu Swap. Rak yang berisi lebih
        banyak daripada slipnya adalah kejadian nyata; layar yang membuatnya tak bisa
        diketik hanya memindahkan kebingungannya ke tempat yang tak punya penjelasan.
      */}
      <IsianKondisi
        label="Bagus"
        productName={productName}
        nilai={nilai.good}
        onUbah={(good) => onUbah({ ...nilai, good })}
      />
      <IsianKondisi
        label="Dekat exp"
        productName={productName}
        nilai={nilai.obbf}
        onUbah={(obbf) => onUbah({ ...nilai, obbf })}
      />
      <IsianKondisi
        label="Rusak"
        productName={productName}
        nilai={nilai.spoiled}
        onUbah={(spoiled) => onUbah({ ...nilai, spoiled })}
      />

      <View className="rounded-xl border border-border bg-muted p-3">
        <Text size="xs" className="text-hint">
          {lebih
            ? `Dikembalikan ${formatNumber(kembali)} pcs, padahal slip ini hanya berisi ${formatNumber(qtySlip)} pcs. Kelebihannya dicatat lewat menu Swap — barang itu sudah tertagih di kunjungan sebelumnya.`
            : `Laku ${formatNumber(qtySlip - kembali)} pcs · ${formatCurrency((qtySlip - kembali) * unitPrice)}`}
        </Text>
      </View>
    </Sheet>
  );
}

/**
 * Satu kondisi. Labelnya di ATAS steppernya: label di samping memakan lebar yang dibutuhkan
 * kotak angka, dan yang pertama menyempit saat setelan "Ukuran teks" dibesarkan justru
 * kotak angkanya.
 *
 * `accessibilityLabel` menyebut PRODUKNYA juga — pembaca layar melafalkan "Bagus" tiga kali
 * berturut-turut tanpa satu pun menyebut milik siapa.
 */
function IsianKondisi({
  label,
  productName,
  nilai,
  onUbah,
}: {
  label: string;
  productName: string;
  nilai: string;
  onUbah: (nilai: string) => void;
}) {
  return (
    <View className="gap-1.5">
      <Text size="sm" className="font-semibold text-foreground">
        {label}
      </Text>
      <StepperJumlah
        nilai={nilai}
        onUbah={onUbah}
        accessibilityLabel={`Jumlah ${label} ${productName}`}
      />
    </View>
  );
}

function toQty(raw: string): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 0;
}
