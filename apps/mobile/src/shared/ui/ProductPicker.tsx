import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import type { Product } from "@anekasnack/types";
import { Input } from "@/src/shared/ui/Input";
import { Text } from "@/src/shared/ui/Text";

/**
 * Pemilih produk untuk baris top-up / titip / terima cargo.
 *
 * **Katalognya datang sebagai PROP, tidak dibaca sendiri dari DAO.** Komponen ini dipakai
 * dua fitur (`topup` dan `titip`), dan `features/*` dilarang saling impor — jadi ia turun
 * ke `shared/ui`, lapisan terbawah. Lapisan itu tidak boleh mengimpor `db/` (arah
 * dependensinya `db → shared`), sehingga pembacaan katalog tinggal di pemanggilnya: tiap
 * fitur punya hook `useProdukKatalog()`-nya sendiri yang membaca `catalogDao`. Pola yang
 * sama dengan `logoutSlot` — komponen bawah menerima, lapisan atas yang merakit.
 *
 * Pencariannya di KLIEN, dan itu memang berbeda dari combobox web yang mencari di server.
 * Alasannya sederhana: seluruh katalog sudah ada di perangkat lewat `/sync/pull` — meminta
 * server untuk sesuatu yang sudah ada di tangan berarti layar mati saat sinyal hilang,
 * padahal justru di sanalah sales bekerja.
 *
 * **Dua mode, dan `multi` adalah pembedanya.**
 *
 * - Baku (`multi` tak diisi): satu produk terpilih, `onPilih` menerima produknya.
 * - `multi`: BEBERAPA produk sekaligus. `terpilihIds` adalah kebenaran tampilannya —
 *   komponen ini tidak menyimpan pilihan sendiri, sebab yang benar-benar terpilih adalah
 *   apa yang ada di DRAF pemanggil. Baris draf yang dihapus lewat tombol × pada layar
 *   otomatis membuat centangnya lepas, tanpa satu pun sinkronisasi state.
 *   `onUbah(produk, terpilih)` menyebut ARAH perubahannya, bukan sekadar "diketuk":
 *   pemanggil menambah baris draf saat `true` dan membuangnya saat `false`, dan tidak
 *   perlu menghitung ulang apakah produk itu sudah ada.
 *
 * Mode multi ada karena alurnya, bukan API-nya, yang lambat: `POST` top-up dan titip
 * sama-sama menerima `items[]` sekali kirim, sedangkan layarnya dulu menuntut
 * pilih → isi jumlah → Tambah, sepuluh kali untuk sepuluh produk.
 */

/** Yang terlihat tanpa mencari. Sisanya lewat `?search` — pola combobox web. */
const BATAS_HASIL = 6;

type ProductPickerProps = { products: Product[] } & (
  | {
      multi?: false;
      onPilih: (product: Product) => void;
      terpilihId?: string | null;
    }
  | {
      multi: true;
      /** Id produk yang sedang ada di draf pemanggil. */
      terpilihIds: readonly string[];
      onUbah: (product: Product, terpilih: boolean) => void;
    }
);

export function ProductPicker(props: ProductPickerProps) {
  const { products } = props;
  const [cari, setCari] = useState("");

  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const aktif = products.filter((p) => p.isActive);
    if (!q) return aktif.slice(0, BATAS_HASIL);
    return aktif
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .slice(0, BATAS_HASIL);
  }, [products, cari]);

  return (
    <View className="gap-2">
      <Input
        label="Produk"
        icon="search"
        placeholder="Cari nama atau SKU"
        value={cari}
        onChangeText={setCari}
      />
      {props.multi ? (
        <Text size="xs" className="text-hint">
          Ketuk beberapa produk sekaligus — jumlah tiap produk diisi di daftar di bawah.
        </Text>
      ) : null}
      {hasil.length === 0 ? (
        <Text size="sm" className="px-1 text-muted-foreground">
          Tidak ada produk yang cocok. Katalog tersimpan di perangkat — tarik-segarkan bila
          produknya memang baru.
        </Text>
      ) : (
        hasil.map((p) => {
          // Dihitung di sini, di dalam `map`, supaya penyempitan tipe union terjadi pada
          // ekspresi yang sama dengan pemeriksaannya.
          const terpilih = props.multi
            ? props.terpilihIds.includes(p.id)
            : props.terpilihId === p.id;

          return (
            <Pressable
              key={p.id}
              // Peran BEDA per mode dan itu bukan kosmetik: pembaca layar mengumumkan
              // "tercentang/tidak" pada checkbox, sedangkan tombol hanya berbunyi namanya
              // — dan pada daftar yang bisa dipilih banyak, tanpa itu mustahil tahu mana
              // yang sudah masuk draf.
              accessibilityRole={props.multi ? "checkbox" : "button"}
              accessibilityState={
                props.multi ? { checked: terpilih } : { selected: terpilih }
              }
              onPress={() => {
                if (props.multi) props.onUbah(p, !terpilih);
                else props.onPilih(p);
              }}
              // 44 minimum — ambang sentuh untuk jempol yang tidak sedang membidik.
              style={{ minHeight: 44 }}
              className={`flex-row items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                terpilih ? "border-primary bg-primary-soft" : "border-border bg-card"
              }`}
            >
              <View className="flex-1 gap-0.5">
                <Text size="sm" className="font-semibold text-foreground">
                  {p.name}
                </Text>
                <Text size="xs" className="text-muted-foreground">
                  {p.sku}
                </Text>
              </View>
              {/* Kotak centang DIRENDER juga saat kosong, bukan hanya saat tercentang:
                  penanda yang muncul-hilang membuat lebar barisnya bergeser, dan daftar
                  yang berkedip saat dipilih terbaca sebagai daftar yang salah gambar. */}
              {props.multi ? (
                <Feather
                  name={terpilih ? "check-square" : "square"}
                  size={20}
                  className={terpilih ? "text-primary-strong" : "text-muted-foreground"}
                />
              ) : null}
            </Pressable>
          );
        })
      )}
    </View>
  );
}
