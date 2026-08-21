import { useState } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import type { Product, TopupRequest, TopupStatus } from "@anekasnack/types";
import { Banner } from "@/src/shared/ui/Banner";
import { BarRingkasan } from "@/src/shared/ui/BarRingkasan";
import { Button } from "@/src/shared/ui/Button";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { IconBadge } from "@/src/shared/ui/IconBadge";
import { Input } from "@/src/shared/ui/Input";
import { StepperJumlah } from "@/src/shared/ui/StepperJumlah";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import type { Tone } from "@/src/shared/ui/tone";
import { ProductPicker } from "@/src/shared/ui/ProductPicker";
import { useProdukKatalog, useTopupRequests } from "../hooks";
import { ajukanTopup, FieldMutationError } from "../mutations";
import { labelProduk } from "@/src/shared/lib/product-label";

/**
 * Ajukan top-up (§6.3).
 *
 * **Tidak ada aksi "Penuhi" di sini, dan tidak akan pernah ada.** Pemenuhan ADALAH
 * pengiriman cargo: gudang menerbitkan `POST /cargo/shipments` yang menyebut permintaan ini,
 * dan statusnya bergerak SENDIRI ke `FULFILLED`/`PARTIALLY_FULFILLED` (UC-W-13 Alt-A). Aksi
 * yang mengubah status tanpa memindahkan barang hanya melahirkan status yang berbohong.
 *
 * `destination` juga bukan keputusan melainkan USULAN — gudang yang menetapkan loket
 * sebenarnya, karena gudanglah yang tahu ekspedisi mana yang melayani rute itu hari ini.
 *
 * **Produk dipilih BANYAK sekaligus, jumlahnya diisi belakangan di daftar draf.**
 * `POST /topup-requests` memang menerima `items[]` sekali kirim, jadi alur lama
 * (pilih → isi jumlah → Tambah, diulang) memperlambat layarnya saja, bukan servernya —
 * dan sales yang meminta sepuluh produk harus melewatinya sepuluh kali.
 */

const LABEL_STATUS: Record<TopupStatus, string> = {
  PENDING: "Menunggu",
  FULFILLED: "Dikirim penuh",
  PARTIALLY_FULFILLED: "Dikirim sebagian",
  REJECTED: "Ditolak",
};

const TONE_STATUS: Record<TopupStatus, Tone> = {
  PENDING: "warning",
  FULFILLED: "success",
  PARTIALLY_FULFILLED: "info",
  REJECTED: "danger",
};

/** Ikon status — penanda yang bisa dikenali sekilas di riwayat yang panjang. */
const IKON_STATUS: Record<TopupStatus, keyof typeof Feather.glyphMap> = {
  PENDING: "clock",
  FULFILLED: "check",
  PARTIALLY_FULFILLED: "truck",
  REJECTED: "x",
};

/**
 * `qty` sengaja STRING, mengikuti `StepperJumlah`: isian yang sedang dikosongkan pengguna
 * harus boleh kosong selagi diketik. Arti string kosong ditetapkan di sini — sama dengan
 * nol, dan nol tidak ikut terkirim.
 */
interface BarisDraf {
  productId: string;
  productName: string;
  qty: string;
}

export function TopupScreen() {
  const { data: requests } = useTopupRequests();
  // Katalog dibaca DI SINI lalu dioperkan: `ProductPicker` tinggal di `shared/ui` karena
  // dipakai dua fitur, dan lapisan itu tidak boleh mengimpor `db/`.
  const katalog = useProdukKatalog();
  const [baris, setBaris] = useState<BarisDraf[]>([]);
  const [tujuan, setTujuan] = useState("");
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);

  /**
   * Yang benar-benar akan terkirim — bukan seluruh baris draf.
   *
   * Produk masuk draf dengan jumlah 0 (memilihnya baru menyatakan "produk ini ikut",
   * belum berapa banyak), dan baris bernilai nol DIBUANG sebelum dikirim: `@Positive` di
   * backend menolaknya, dan "tidak jadi diminta" memang paling jujur dinyatakan dengan
   * ketiadaan baris. Karena itu bar ringkasan dan label tombol di bawah menghitung dari
   * SINI — bar yang mencacah baris kosong menjanjikan barang yang tak pernah masuk
   * dokumen.
   */
  const siap = baris
    .map((b) => ({ ...b, qty: Number(b.qty) }))
    .filter((b) => Number.isInteger(b.qty) && b.qty > 0);
  const totalPcs = siap.reduce((sum, b) => sum + b.qty, 0);
  const belumDiisi = baris.length - siap.length;

  /**
   * Produk yang sama DIGABUNG menjadi satu baris — berbeda dari packing list titip,
   * permintaan top-up tidak punya kemasan. Dua baris "sanjai 60" pada satu permintaan
   * hanya membuat gudang menebak apakah itu 60 atau 120. Karena itu satu produk = satu
   * baris, dan centang di pemilih cukup menyatakan ada-tidaknya.
   */
  const ubahPilihan = (produk: Product, terpilih: boolean) => {
    setError(null);
    setBaris((lama) => {
      if (!terpilih) return lama.filter((b) => b.productId !== produk.id);
      if (lama.some((b) => b.productId === produk.id)) return lama;
      return [...lama, { productId: produk.id, productName: produk.name, qty: "0" }];
    });
  };

  const kirim = () => {
    setError(null);
    setSukses(null);
    try {
      ajukanTopup({
        destination: tujuan,
        notes: catatan,
        // `productName` ikut supaya baris optimistic punya nama; skema payload
        // membuangnya sebelum dikirim, jadi server tetap menerima bentuk yang sama.
        items: siap.map(({ productId, productName, qty }) => ({ productId, productName, qty })),
      });
      setBaris([]);
      setTujuan("");
      setCatatan("");
      setSukses("Permintaan terkirim ke antrean. Gudang melihatnya begitu ada jaringan.");
    } catch (err) {
      setError(
        err instanceof FieldMutationError ? err.message : "Permintaan gagal diajukan. Coba lagi.",
      );
    }
  };

  return (
    <Screen>
      <Card>
        <Text size="lg" className="font-bold text-foreground">
          Permintaan baru
        </Text>

        <ProductPicker
          products={katalog}
          multi
          terpilihIds={baris.map((b) => b.productId)}
          onUbah={ubahPilihan}
        />

        {/* Draf TIDAK dibungkus kotak sendiri di dalam kartu — kotak-dalam-kotak membuat
            kartunya terbaca sebagai dua kartu yang kebetulan bertumpuk. */}
        {baris.length > 0 ? (
          <View className="gap-3.5 border-border border-t pt-3.5">
            {baris.map((b) => (
              <View key={b.productId} className="gap-1.5">
                <View className="flex-row items-center gap-3">
                  <Text size="sm" className="flex-1 font-semibold text-foreground">
                    {labelProduk(b.productName)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Hapus ${labelProduk(b.productName)}`}
                    hitSlop={10}
                    onPress={() =>
                      setBaris((lama) => lama.filter((x) => x.productId !== b.productId))
                    }
                  >
                    <Feather name="x" size={18} className="text-danger-strong" />
                  </Pressable>
                </View>
                {/* Stepper, bukan isian polos: di lapangan yang paling sering dilakukan adalah
                    menambah satu-dua kemasan dari angka yang sudah ada — dan mengetik ulang di
                    papan ketik numerik sambil berdiri menuntut tiga langkah. Mengetik tetap bisa
                    untuk lompatan besar. */}
                <StepperJumlah
                  nilai={b.qty}
                  onUbah={(nilai) =>
                    setBaris((lama) =>
                      lama.map((x) => (x.productId === b.productId ? { ...x, qty: nilai } : x)),
                    )
                  }
                  accessibilityLabel={`Jumlah ${labelProduk(b.productName)}`}
                />
              </View>
            ))}
            {/* Kenapa tombol di bawah bisa mati padahal daftarnya tidak kosong. Tanpa
                kalimat ini, baris berjumlah 0 terlihat sudah diminta padahal ia akan
                hilang tanpa jejak saat dikirim. */}
            {belumDiisi > 0 ? (
              <Text size="xs" className="text-hint">
                {formatNumber(belumDiisi)} produk masih berjumlah 0 dan tidak akan ikut
                terkirim. Isi jumlahnya, atau hapus barisnya.
              </Text>
            ) : null}
          </View>
        ) : null}

        <Input
          label="Usulan loket tujuan (opsional)"
          icon="map-pin"
          placeholder="mis. Loket Sentral Bireuen"
          value={tujuan}
          onChangeText={setTujuan}
        />
        <Input
          label="Catatan (opsional)"
          icon="edit-3"
          value={catatan}
          onChangeText={setCatatan}
        />

        {error ? <Banner tone="danger" message={error} /> : null}
        {sukses ? <Banner tone="success" message={sukses} /> : null}

        {/* Menyebut BERAPA yang belum terkirim, tepat sebelum tombolnya — yang dibaca
            terakhir sebelum menekan Ajukan harus angka yang akan terkirim. Draf kosong
            TIDAK menghasilkan bar berbunyi "0 produk": bar yang selalu ada berhenti
            dibaca justru saat isinya berubah. */}
        {siap.length > 0 ? (
          <BarRingkasan
            icon="package"
            tone="warning"
            judul={`${formatNumber(siap.length)} produk · ${formatNumber(totalPcs)} pcs belum diajukan`}
            keterangan="Baru sampai ke gudang setelah Anda menekan tombol di bawah."
          />
        ) : null}

        <Button
          label={siap.length === 0 ? "Ajukan top-up" : `Ajukan ${siap.length} produk`}
          iconLeft="send"
          disabled={siap.length === 0}
          onPress={kirim}
        />
        <Text size="xs" className="text-muted-foreground">
          Tujuan hanya usulan — gudang yang menetapkan loket pengiriman sebenarnya.
        </Text>
      </Card>

      <View className="gap-2">
        <SectionTitle judul="Permintaan saya" keterangan="Seluruh top-up pada trip ini" />
        {requests.length === 0 ? (
          <EmptyState icon="package" pesan="Belum ada permintaan top-up pada trip ini." />
        ) : (
          requests.map((r) => <KartuTopup key={r.id} request={r} />)
        )}
      </View>
    </Screen>
  );
}

/**
 * Satu permintaan sebagai kartu berhirarki — bentuk yang sama dengan riwayat biaya dan
 * kartu titipan: lencana status menjawab "sedang apa", judul menjawab "ke mana", dan
 * sisanya turun menjadi baris redup di bawah garis.
 *
 * Chip status DIPERTAHANKAN di samping lencana meski warnanya sama: warna sendirian bukan
 * keterangan — "Dikirim sebagian" dan "Dikirim penuh" mustahil dibedakan dari rona ikon,
 * dan justru itu bedanya yang menentukan apakah sales masih perlu menunggu kiriman kedua.
 *
 * **Catatan yang diketik sales DITAMPILKAN kembali di sini.** Ia satu-satunya tempat
 * keterangan bebas permintaan itu bisa dibaca lagi: isian di form dikosongkan begitu
 * terkirim, sehingga catatan yang tak pernah muncul lagi memaksa sales mengetik ulang
 * keterangan yang sama pada permintaan berikutnya — dan menghilangkan satu-satunya cara
 * mengetahui APA yang sebenarnya ia minta ketika gudang hanya memenuhi sebagian.
 */
function KartuTopup({ request }: { request: TopupRequest }) {
  const totalDiminta = request.items.reduce((sum, i) => sum + i.qty, 0);
  const totalDikirim = request.items.reduce((sum, i) => sum + i.fulfilledQty, 0);
  const catatan = request.notes?.trim();

  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-3.5">
        <IconBadge icon={IKON_STATUS[request.status]} tone={TONE_STATUS[request.status]} />

        <View className="flex-1 gap-0.5">
          <Text size="base" className="font-semibold text-foreground">
            {/* Tanpa usulan bukan berarti tanpa tujuan: gudang tetap menetapkannya.
                Menampilkan "—" di sini akan terbaca seperti data yang hilang. */}
            {request.destination?.trim() || "Tanpa usulan loket"}
          </Text>
          {/* Dokumen → ditampilkan memakai ZONA DOKUMEN, berlabel WIB/WITA/WIT. Sales
              lintas provinsi benar-benar berpindah zona. */}
          <Text size="xs" className="text-muted-foreground">
            {formatDateTime(request.requestedAt, request.createdTz)}
          </Text>
        </View>

        <Chip label={LABEL_STATUS[request.status]} tone={TONE_STATUS[request.status]} />
      </View>

      <View className="gap-2 border-border border-t pt-3">
        {request.items.map((item) => (
          <View
            key={item.id ?? item.productId}
            className="flex-row items-start justify-between gap-3"
          >
            <Text size="sm" className="flex-1 text-foreground">
              {labelProduk(item.productName)}
            </Text>
            {/* `fulfilledQty` dipajang berdampingan dengan `qty` supaya "terpenuhi sebagian"
                terbaca sebagai ANGKA, bukan hanya sebagai label status. */}
            <Text size="sm" className="shrink font-semibold text-foreground">
              {formatNumber(item.fulfilledQty)} dari {formatNumber(item.qty)} pcs
            </Text>
          </View>
        ))}

        {/* Totalnya disebut sekali di bawah: permintaan sepuluh produk membuat "berapa
            yang sudah datang" mustahil dijawab tanpa menjumlahkan sepuluh baris dengan
            jari — dan itulah satu-satunya angka yang dicari sales saat membuka riwayat. */}
        <Text size="xs" className="text-hint">
          {formatNumber(request.items.length)} produk ·{" "}
          {formatNumber(totalDikirim)} dari {formatNumber(totalDiminta)} pcs sudah dikirim
        </Text>
      </View>

      {/* Dipisah garis, bukan disisipkan di antara baris produk — sama dengan catatan di
          riwayat biaya: ia kalimat bebas yang panjangnya tak bisa diduga, dan di tengah blok
          angka ia mendorong jumlah keluar dari garis pandang yang pertama dicari mata.

          Diberi label "Catatan Anda" karena tepat di bawahnya bisa muncul alasan penolakan
          dari GUDANG. Dua kalimat bebas yang bertumpuk tanpa keterangan membuat catatan
          sales sendiri terbaca sebagai jawaban gudang. */}
      {catatan ? (
        <View className="gap-1 border-border border-t pt-3">
          <Text size="xs" className="font-semibold text-muted-foreground">
            Catatan Anda
          </Text>
          <Text size="sm" className="text-muted-foreground">
            {catatan}
          </Text>
        </View>
      ) : null}

      {request.rejectReason ? (
        <Banner tone="danger" title="Alasan penolakan" message={request.rejectReason} />
      ) : null}
    </Card>
  );
}
