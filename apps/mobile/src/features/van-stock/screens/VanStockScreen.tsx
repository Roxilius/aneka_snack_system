import { RefreshControl, View } from "react-native";
import { formatNumber } from "@anekasnack/format";
import { Banner } from "@/src/shared/ui/Banner";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { IconBadge } from "@/src/shared/ui/IconBadge";
import { Kisi } from "@/src/shared/ui/Kisi";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import type { PenyegaranLapangan } from "@/src/shared/lib/field-refresh";
import { useResponsive } from "@/src/shared/lib/responsive";
import { useCurrentTrip, useVanStock } from "../hooks";

/**
 * Muatan van — isi van trip berjalan, per produk dan per KONDISI (§5.3).
 *
 * Empat aturan yang membentuk layar ini:
 *
 * 1. **`GOOD` berdiri sendiri; `OBBF`/`SPOILED` di bawahnya, tidak pernah dijumlahkan ke
 *    dalamnya.** Ini bukan pilihan tata letak. Yang boleh ditawarkan ke outlet hanya
 *    `GOOD`, dan satu angka gabungan membuat sales menjanjikan barang yang tak boleh
 *    dijual — kesalahan yang baru ketahuan setelah kesepakatan dibuat di depan pemilik
 *    toko, dan yang menanggungnya sales itu sendiri.
 * 2. **Dibaca dari modul STOK, dan DI-CACHE.** Sales membuka daftar ini justru saat
 *    berdiri di depan outlet, yaitu saat sinyal paling sering tidak ada. Layar yang kosong
 *    tanpa jaringan berarti menawarkan barang dari ingatan.
 * 3. **Van kosong DIBEDAKAN dari van yang belum tertarik.** Keduanya menghasilkan daftar
 *    kosong; hanya yang pertama berarti "memang tidak ada barang", dan hanya yang kedua
 *    bisa diperbaiki sales sendiri lewat tarik-untuk-segarkan.
 * 4. **Saldo MINUS ditampilkan apa adanya**, bukan dipotong ke nol. Ia hasil sah opname
 *    selisih kurang (§5.4) dan justru baris yang paling perlu dilaporkan ke gudang —
 *    membulatkannya ke nol menyembunyikan selisih yang sedang dicari orang.
 *
 * Tarik-untuk-segarkan menyegarkan SELURUH data lapangan, bukan hanya saldo van — dan
 * orkestratornya (`src/sync/field.ts`) mengimpor fitur, jadi layar ini tidak boleh
 * menunjuk balik ke sana. Ia menerimanya sebagai PROP dari route `app/(app)/trip/
 * van-stock.tsx`, pola yang sama dengan tab Beranda dan tab Trip.
 */
export function VanStockScreen({ penyegaran }: { penyegaran: PenyegaranLapangan }) {
  const { data: trip } = useCurrentTrip();
  const { produk, ringkasan, vanLocationId, belumPernahTersinkron } = useVanStock();
  const { refreshing, error, refresh } = penyegaran;
  /**
   * Isi van DIPINDAI — sales mencari satu nama produk di antara puluhan, bukan membacanya
   * berurutan. Karena itu ia berkolom dua begitu lebar isinya memungkinkan; varian `daftar`
   * cocok dengan prop `lebar` pada `Screen` di bawah.
   */
  const { basisDaftar } = useResponsive("daftar");

  return (
    <Screen
      lebar="daftar"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      {error ? <Banner tone="warning" message={error} /> : null}

      {!trip ? (
        <Banner
          tone="info"
          title="Belum ada trip"
          message="Anda belum dijadwalkan menjalani trip, jadi belum ada van yang dimuat. Tarik layar ini ke bawah untuk menyegarkan."
        />
      ) : !vanLocationId ? (
        /**
         * Trip tanpa `vanLocationId` hanya mungkin pada baris cache LAMA — kolomnya
         * ditambahkan belakangan, sedangkan backend menjadikannya NOT NULL. Menebak
         * lokasinya akan memajang saldo gudang sebagai isi van, jadi layar mengaku saja.
         */
        <Banner
          tone="warning"
          icon="download-cloud"
          message="Data trip di perangkat ini belum menyebut van mana yang dipakai, jadi muatannya belum bisa dibaca. Tarik layar ini ke bawah selagi ada jaringan."
        />
      ) : (
        <>
          <RingkasanMuatan ringkasan={ringkasan} />

          <View className="gap-2">
            <SectionTitle
              judul="Isi van"
              keterangan="Qty per kondisi. Hanya BAGUS yang boleh ditawarkan ke outlet — OBBF dan RUSAK berdiri sendiri dan tidak ikut dijumlahkan."
            />
            {produk.length === 0 ? (
              <EmptyState
                icon={belumPernahTersinkron ? "download-cloud" : "package"}
                tone={belumPernahTersinkron ? "warning" : "netral"}
                pesan={
                  belumPernahTersinkron
                    ? "Muatan van belum pernah tertarik ke perangkat ini. Tarik layar ini ke bawah selagi ada jaringan sebelum memakainya sebagai pegangan."
                    : "Van ini sedang kosong. Ajukan top-up dari tab Trip bila Anda masih punya outlet yang harus dilayani."
                }
              />
            ) : (
              <Kisi basis={basisDaftar}>
                {produk.map((p) => (
                  <KartuProduk
                    key={p.productId}
                    nama={p.productName}
                    good={p.good}
                    obbf={p.obbf}
                    spoiled={p.spoiled}
                  />
                ))}
              </Kisi>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

/**
 * Ringkasan di atas daftar. `pcsGood` dan cacah SKU-nya menjawab "berapa banyak yang bisa
 * saya jual"; barang tak layak jual muncul sebagai PERINGATAN terpisah, bukan sebagai
 * angka ketiga yang sejajar — menyejajarkannya mengundang penjumlahan yang justru dilarang
 * di layar ini.
 */
function RingkasanMuatan({
  ringkasan,
}: {
  ringkasan: { skuLayakJual: number; pcsLayakJual: number; pcsGood: number; pcsObbf: number; pcsSpoiled: number };
}) {

  return (
    <View className="gap-2">
      <Card className="flex-row items-center gap-3.5">
        {/* `package` untuk kuantitas — `hash` dilarang (lihat `shared/ui/IconBadge`). */}
        <IconBadge icon="package" tone="success" />
        <View className="flex-1 gap-0.5">
          <Text size="xs" className="text-muted-foreground">
            Siap dijual di van
          </Text>
          <Text size="xl" className="font-bold text-foreground">
            {formatNumber(ringkasan.pcsLayakJual)} pcs
          </Text>
          {/* Rinciannya disebut karena OBBF perlu DIDAHULUKAN, bukan disamakan dengan
              barang bagus: sales yang tahu ada 40 pcs lewat best-before akan menawarkannya
              lebih dulu, dan itulah satu-satunya cara barang itu tidak berakhir rusak. */}
          <Text size="xs" className="text-hint">
            {formatNumber(ringkasan.skuLayakJual)} jenis · {formatNumber(ringkasan.pcsGood)}{" "}
            bagus + {formatNumber(ringkasan.pcsObbf)} lewat best-before
          </Text>
        </View>
      </Card>

      {ringkasan.pcsObbf > 0 ? (
        <Banner
          tone="warning"
          icon="clock"
          title={`${formatNumber(ringkasan.pcsObbf)} pcs lewat best-before`}
          message="Masih LAYAK dijual dan sudah termasuk angka siap jual di atas — tapi dahulukan menawarkannya. Bila keburu rusak, ia berhenti bisa dijual sama sekali."
        />
      ) : null}

      {ringkasan.pcsSpoiled > 0 ? (
        <Banner
          tone="danger"
          icon="alert-triangle"
          title={`${formatNumber(ringkasan.pcsSpoiled)} pcs rusak di van`}
          message="TIDAK termasuk angka siap jual di atas dan tidak boleh ditawarkan ke outlet. Titipkan di loket bila van sudah sesak, atau kembalikan ke gudang saat trip ditutup."
        />
      ) : null}
    </View>
  );
}

/**
 * Satu produk, satu KARTU. Qty `GOOD` dipajang besar di kanan; dua kondisi lain hanya
 * muncul bila memang ada isinya — baris "OBBF 0 · Rusak 0" di setiap produk hanya menambah
 * teks yang harus dilewati mata untuk sampai ke angka yang dicari.
 *
 * Bentuknya kartu, bukan baris bergaris pemisah di dalam satu kartu besar: begitu daftarnya
 * dipecah menjadi dua kolom, garis pemisah horizontal kehilangan artinya — ia menyambung
 * dua produk yang justru berada di kolom berbeda.
 */
function KartuProduk({
  nama,
  good,
  obbf,
  spoiled,
}: {
  nama: string;
  good: number;
  obbf: number;
  spoiled: number;
}) {
  const catatan: string[] = [];
  if (obbf !== 0) catatan.push(`${formatNumber(obbf)} pcs OBBF`);
  if (spoiled !== 0) catatan.push(`${formatNumber(spoiled)} pcs rusak`);

  return (
    <View className="flex-1 flex-row items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="flex-1 gap-1">
        <Text size="base" className="font-semibold text-foreground">
          {nama}
        </Text>
        {catatan.length > 0 ? (
          <Text size="xs" className="text-warning-strong">
            Tidak boleh dijual: {catatan.join(" · ")}
          </Text>
        ) : null}
      </View>
      <View className="items-end">
        {/* Habis dan minus keduanya ditandai — nol berarti tak ada yang bisa ditawarkan,
            minus berarti hitungan gudang dan isi van sedang berselisih. */}
        <Text
          size="xl"
          className={`font-bold ${good > 0 ? "text-foreground" : "text-danger-strong"}`}
        >
          {formatNumber(good)}
        </Text>
        <Text size="xs" className="text-muted-foreground">
          pcs bagus
        </Text>
      </View>
    </View>
  );
}
