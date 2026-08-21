import { useState } from "react";
import { View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { cargoVarianceLines, computeCargoVariances } from "@anekasnack/calc";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import type { CargoShipment, CargoStatus, PackingListItem } from "@anekasnack/types";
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
import { LABEL_KONDISI } from "@/src/shared/lib/stock-condition";
import { useCargoShipments, useNamaProduk } from "../hooks";
import { ambilCargo, FieldMutationError } from "../mutations";

/**
 * Ambil cargo di loket (§6.2).
 *
 * Tiga hal yang membentuk layar ini:
 *
 * 1. **Tidak ada status "tiba".** `CARGO_STATUSES` hanya `IN_TRANSIT` → `PICKED_UP`
 *    (`ARRIVED` dibuang 19 Jul 2026): tak seorang pun punya cara mengetahui kapan barang
 *    sampai di loket, jadi status itu akan selalu diisi tebakan.
 * 2. **Jumlah diterima BOLEH berbeda dari yang dikirim.** Itu sebabnya setiap baris punya
 *    isian sendiri yang diisi awal dengan angka packing list: yang dicatat adalah apa yang
 *    benar-benar naik van, bukan apa yang tertulis di surat jalan.
 * 3. **Sisa yang tak muat BUKAN urusan layar ini** — ia dokumen titip tersendiri (tab
 *    Titipan, `sourceLocationId` = lokasi transit cargo). Satu dokumen yang memindahkan
 *    stok ke dua arah tak bisa lagi menjawab berapa yang benar-benar naik van.
 */

/**
 * Riwayat memuat DUA keadaan, bukan satu. `status !== "IN_TRANSIT"` menyisakan `PICKED_UP`
 * dan `CANCELED`, dan keduanya tidak boleh terbaca sama: kiriman yang dibatalkan gudang
 * tidak pernah naik van, sehingga kartu bercentang hijau bertuliskan "sudah diambil" akan
 * membuat sales mencari barang yang memang tak pernah dikirim.
 */
const LABEL_STATUS: Partial<Record<CargoStatus, string>> = {
  PICKED_UP: "Sudah diambil",
  CANCELED: "Dibatalkan",
};

const TONE_STATUS: Partial<Record<CargoStatus, Tone>> = {
  PICKED_UP: "success",
  CANCELED: "netral",
};

const IKON_STATUS: Partial<Record<CargoStatus, keyof typeof Feather.glyphMap>> = {
  PICKED_UP: "check",
  CANCELED: "slash",
};

export function CargoScreen() {
  const { data: semua, menunggu } = useCargoShipments();
  // Dibaca SEKALI di sini lalu dioperkan ke tiap kartu: pencarian nama di dalam kartu
  // berarti satu langganan katalog per baris riwayat.
  const namaProduk = useNamaProduk();
  const riwayat = semua.filter((c) => c.status !== "IN_TRANSIT");

  return (
    <Screen>
      <View className="gap-2">
        <SectionTitle
          judul="Menunggu diambil"
          keterangan="Kiriman gudang yang belum Anda terima di loket"
        />
        {menunggu.length === 0 ? (
          <EmptyState
            icon="truck"
            pesan="Tidak ada kiriman yang menunggu diambil. Tarik-segarkan dari tab Trip bila gudang baru saja mengirim."
          />
        ) : (
          menunggu.map((c) => <KartuAmbil key={c.id} shipment={c} namaProduk={namaProduk} />)
        )}
      </View>

      {riwayat.length > 0 ? (
        <View className="gap-2">
          <SectionTitle
            judul="Riwayat kiriman"
            keterangan="Yang sudah diambil, dan yang dibatalkan gudang sebelum sempat diambil"
          />
          {riwayat.map((c) => (
            <KartuRiwayat key={c.id} shipment={c} namaProduk={namaProduk} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

/**
 * Catatan yang ditulis GUDANG saat menerbitkan surat jalan — bukan catatan sales.
 *
 * Datanya sudah lama ada di cache, tipe, dan skema zod; yang belum ada selama ini hanya
 * menampilkannya, sehingga keterangan seperti "kardus B basah" berhenti di perangkat tanpa
 * pernah sampai ke orang yang berdiri di depan kardusnya.
 *
 * **Diberi label, tidak dibiarkan sebagai kalimat telanjang.** Di kartu riwayat ia akan
 * bertetangga dengan catatan PENGAMBILAN milik sales sendiri, dan dua kalimat bebas yang
 * bertumpuk tanpa keterangan membuat catatan sales terbaca sebagai jawaban gudang — persis
 * kasus yang sudah dilunasi di kartu top-up ("Catatan Anda" vs alasan penolakan gudang).
 */
function CatatanGudang({ catatan }: { catatan: string | null | undefined }) {
  if (!catatan) return null;

  return (
    <View className="gap-1 border-border border-t pt-3">
      <Text size="xs" className="font-semibold text-muted-foreground">
        Catatan gudang
      </Text>
      <Text size="sm" className="text-muted-foreground">
        {catatan}
      </Text>
    </View>
  );
}

/**
 * Catatan yang ditulis SALES sendiri saat mengambil kiriman (`pickupNotes`).
 *
 * Terpisah dari {@link CatatanGudang} dan selalu berlabel, sebab keduanya berdampingan di
 * kartu riwayat: dua kalimat bebas yang bertumpuk tanpa keterangan membuat catatan sales
 * terbaca sebagai jawaban gudang. Namanya di seluruh rantai memang `pickupNotes`, bukan
 * `notes`, karena alasan yang sama.
 */
function CatatanPengambilan({ catatan }: { catatan: string | null | undefined }) {
  if (!catatan) return null;

  return (
    <View className="gap-1 border-border border-t pt-3">
      <Text size="xs" className="font-semibold text-muted-foreground">
        Catatan Anda saat mengambil
      </Text>
      <Text size="sm" className="text-muted-foreground">
        {catatan}
      </Text>
    </View>
  );
}

/**
 * Chip selisih satu baris. `danger` untuk KURANG dan `warning` untuk lebih, bukan sebaliknya:
 * barang yang tidak sampai adalah kehilangan yang harus ditelusuri gudang, sedangkan
 * kelebihan hanya salah hitung yang barangnya tetap ada.
 */
function ChipSelisih({ variance }: { variance: number }) {
  if (variance === 0) return null;

  return (
    <Chip
      label={`${formatNumber(Math.abs(variance))} ${variance > 0 ? "lebih" : "kurang"}`}
      tone={variance > 0 ? "warning" : "danger"}
    />
  );
}

/**
 * Kiriman yang sudah selesai — bentuk yang sama dengan `KartuAmbil` di bawah, hanya tanpa
 * isian: lencana di kiri, nomor dokumen sebagai judul, chip status di kanan, dan isinya di
 * bawah garis.
 *
 * Isinya dirinci PER BARIS, bukan diringkas jadi satu total. Nomor dokumen dan kata "Sudah
 * diambil" tidak menjawab satu pun pertanyaan yang membuat sales membuka riwayat.
 *
 * **Barisnya berganti bentuk mengikuti apa yang benar-benar diketahui perangkat**, dan itu
 * inti kartu ini:
 *
 * - Kiriman yang jumlah terimanya tersimpan dirinci per (produk, kondisi) — "50 dari 60 pcs
 *   diterima". Lingkup itu bukan pilihan tampilan melainkan lingkup dokumen pengambilan:
 *   kardus yang sudah dibuka di loket tak lagi punya identitas, jadi dua kardus sanjai
 *   adalah SATU baris terima. Penggabungan dan selisihnya dihitung `@anekasnack/calc`,
 *   bukan di kartu ini.
 * - Kiriman TANPA jumlah terima dirinci per baris packing list, lengkap dengan label
 *   kardusnya, dan kaki kartu MENGAKU tidak tahu. Keadaan itu bukan hanya milik kiriman
 *   yang dibatalkan: kiriman yang diambil SEBELUM jumlah terima mulai disimpan tidak akan
 *   pernah punya angkanya di perangkat ini. Menyamakan jumlah kirim dengan jumlah terima
 *   akan melaporkan barang yang mungkin tak pernah naik van.
 */
function KartuRiwayat({
  shipment,
  namaProduk,
}: {
  shipment: CargoShipment;
  namaProduk: (productId: string) => string;
}) {
  const totalPcs = shipment.items.reduce((sum, i) => sum + i.qty, 0);
  const tone = TONE_STATUS[shipment.status] ?? "netral";
  const dibatalkan = shipment.status === "CANCELED";

  const diterima = shipment.receivedItems ?? [];
  // Array KOSONG diperlakukan sama dengan tidak ada: backend tak pernah mengirimnya, jadi
  // satu-satunya cara ia muncul adalah baris cache yang cacat — dan "diterima, 0 baris"
  // adalah pernyataan yang lebih berani daripada yang bisa dipertanggungjawabkan.
  const barisTerima = diterima.length > 0 ? computeCargoVariances(shipment.items, diterima) : null;
  const berselisih = barisTerima?.filter((b) => b.variance !== 0) ?? [];
  const totalTerima = barisTerima?.reduce((sum, b) => sum + b.receivedQty, 0) ?? 0;
  const kurang = berselisih.reduce((sum, b) => sum + Math.max(0, -b.variance), 0);
  const lebih = berselisih.reduce((sum, b) => sum + Math.max(0, b.variance), 0);

  // Packing list yang tak tersalin membuat penyebut pecahan TIDAK diketahui — bukan nol.
  // "50 dari 0 pcs" akan melaporkan seluruh kiriman sebagai kelebihan yang tak pernah ada.
  const packingListHilang = shipment.items.length === 0;

  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-3.5">
        <IconBadge icon={IKON_STATUS[shipment.status] ?? "package"} tone={tone} />

        <View className="flex-1 gap-0.5">
          <Text size="base" className="font-semibold text-foreground">
            {shipment.docNo}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            {shipment.expedition ?? "Ekspedisi tidak dicatat"}
            {shipment.destinationCity ? ` · ${shipment.destinationCity}` : ""}
          </Text>
          {shipment.shippedAt ? (
            // Dokumen → memakai ZONA DOKUMEN, berlabel WIB/WITA/WIT.
            <Text size="xs" className="text-muted-foreground">
              Dikirim {formatDateTime(shipment.shippedAt, shipment.createdTz)}
            </Text>
          ) : null}
          {/* Waktu pengambilan disebut hanya bila TERSIMPAN. Ia dulu tak pernah ada di
              perangkat, dan kiriman lama tetap begitu — barisnya hilang sendiri alih-alih
              memajang tanda hubung yang terbaca seperti kartu yang gagal dimuat. */}
          {shipment.pickedAt ? (
            <Text size="xs" className="text-muted-foreground">
              Diambil {formatDateTime(shipment.pickedAt, shipment.createdTz)}
            </Text>
          ) : null}
        </View>

        {/* Status tetap disebut dengan KATA, bukan hanya rona lencana: "dibatalkan" dan
            "sudah diambil" adalah dua akibat yang berbeda bagi sales, dan warna sendirian
            tidak pernah mengatakan yang mana. */}
        <Chip label={LABEL_STATUS[shipment.status] ?? shipment.status} tone={tone} />
      </View>

      <View className="gap-2.5 border-border border-t pt-3">
        {packingListHilang ? (
          // Menyebut apa yang TERLIHAT, bukan menebak sebabnya: baris "0 baris · 0 pcs"
          // telanjang terbaca seperti gudang mengirim kardus kosong.
          <Text size="sm" className="text-hint">
            Kiriman ini tidak membawa satu pun baris packing list di perangkat ini
            {barisTerima
              ? ", jadi jumlah terima di bawah tidak bisa dibandingkan dengan surat jalan"
              : ", jadi isinya tidak bisa ditampilkan"}
            . Tarik-segarkan dari tab Trip saat ada jaringan.
          </Text>
        ) : null}

        {barisTerima ? (
          barisTerima.map((baris) => (
            // Kunci = (produk, kondisi), dan kali ini ia MEMANG unik: dua kardus produk
            // yang sama sudah digabung `@anekasnack/calc` menjadi satu baris terima.
            <View
              key={`${baris.productId}-${baris.condition}`}
              className="flex-row items-start justify-between gap-3"
            >
              <View className="flex-1 gap-1">
                <Text size="sm" className="text-foreground">
                  {namaProduk(baris.productId)}
                </Text>
                {baris.condition !== "GOOD" ? (
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Chip
                      label={LABEL_KONDISI[baris.condition]}
                      tone={baris.condition === "SPOILED" ? "danger" : "warning"}
                    />
                  </View>
                ) : null}
              </View>
              <View className="shrink items-end gap-1">
                <Text size="sm" className="font-semibold text-foreground">
                  {packingListHilang
                    ? `${formatNumber(baris.receivedQty)} pcs diterima`
                    : `${formatNumber(baris.receivedQty)} dari ${formatNumber(baris.shippedQty)} pcs diterima`}
                </Text>
                {packingListHilang ? null : <ChipSelisih variance={baris.variance} />}
              </View>
            </View>
          ))
        ) : (
          shipment.items.map((item, i) => (
            // Kunci memakai posisi sebagai cadangan: dua kardus berisi produk yang sama
            // adalah baris yang sah, jadi `productId` sendirian tak pernah unik di sini.
            <View
              key={item.id ?? `${item.productId}-${i}`}
              className="flex-row items-start justify-between gap-3"
            >
              <View className="flex-1 gap-1">
                <Text size="sm" className="text-foreground">
                  {namaProduk(item.productId)}
                </Text>
                {item.packageLabel || item.condition !== "GOOD" ? (
                  <View className="flex-row flex-wrap items-center gap-2">
                    {item.packageLabel ? (
                      <Text size="xs" className="text-hint">
                        {item.packageLabel}
                      </Text>
                    ) : null}
                    {/* Kondisi disebut HANYA bila bukan `GOOD` — sama dengan kartu titipan:
                        menuliskan "Bagus" di setiap baris menenggelamkan kata yang benar-benar
                        menuntut perhatian di antara belasan kata yang tidak. */}
                    {item.condition !== "GOOD" ? (
                      <Chip
                        label={LABEL_KONDISI[item.condition]}
                        tone={item.condition === "SPOILED" ? "danger" : "warning"}
                      />
                    ) : null}
                  </View>
                ) : null}
              </View>
              <Text size="sm" className="shrink font-semibold text-foreground">
                {formatNumber(item.qty)} pcs
              </Text>
            </View>
          ))
        )}

        {barisTerima ? (
          <Text size="xs" className="text-hint">
            {formatNumber(barisTerima.length)} baris ·{" "}
            {packingListHilang
              ? `${formatNumber(totalTerima)} pcs diterima`
              : `${formatNumber(totalTerima)} dari ${formatNumber(totalPcs)} pcs diterima`}
          </Text>
        ) : shipment.items.length > 0 ? (
          <Text size="xs" className="text-hint">
            {formatNumber(shipment.items.length)} baris · {formatNumber(totalPcs)} pcs di surat
            jalan
          </Text>
        ) : null}
      </View>

      {/* Ringkasan selisih di bawah garis, dan hanya bila ADA yang berselisih: kartu yang
          isinya cocok tidak perlu mengatakan apa-apa, sedangkan yang tidak cocok harus bisa
          ditemukan tanpa membandingkan belasan baris dengan jari.

          Kalimat keduanya menyebut AKIBATNYA. Sales yang membaca "12 pcs kurang" tanpa
          keterangan akan mengira ada yang harus ia perbaiki sendiri, padahal selisih ini
          sudah menjadi baris penyesuaian di riwayat mutasi yang dibaca gudang saat opname. */}
      {berselisih.length > 0 ? (
        <View className="gap-1 border-border border-t pt-3">
          <Text size="xs" className="font-semibold text-warning-strong">
            {formatNumber(berselisih.length)} baris berselisih dari surat jalan
            {kurang > 0 ? ` · ${formatNumber(kurang)} pcs kurang` : ""}
            {lebih > 0 ? ` · ${formatNumber(lebih)} pcs lebih` : ""}
          </Text>
          <Text size="xs" className="text-hint">
            Gudang mencatat selisih ini sebagai penyesuaian stok — tidak ada yang perlu Anda
            perbaiki dari sini.
          </Text>
        </View>
      ) : null}

      <CatatanGudang catatan={shipment.notes} />
      <CatatanPengambilan catatan={shipment.pickupNotes} />

      {/* Kalimat ini menyebut SEBAB angkanya berhenti di isi surat jalan. Tanpa itu, "60 pcs"
          di kartu berjudul "Sudah diambil" akan dibaca sebagai 60 pcs yang diterima.

          TETAP ADA, hanya jadi bersyarat: ia muncul untuk kiriman yang jumlah terimanya tak
          diketahui perangkat ini — termasuk kiriman yang diambil SEBELUM angka itu mulai
          disimpan, yang tak akan pernah memilikinya. Kartu yang punya angkanya tidak lagi
          perlu mengaku tidak tahu, dan kartu yang isinya tak tersalin tidak punya "angka di
          atas" untuk dijelaskan. Kalimat pembatalan tidak berubah: kiriman yang dibatalkan
          memang tak pernah punya jumlah terima. */}
      {shipment.items.length > 0 && !barisTerima ? (
        <View className="border-border border-t pt-3">
          <Text size="xs" className="text-hint">
            {dibatalkan
              ? "Kiriman dibatalkan gudang sebelum sempat diambil — barang di atas tidak pernah naik van."
              : "Angka di atas adalah isi surat jalan, bukan jumlah yang Anda terima. Jumlah yang benar-benar diterima tidak tersimpan di perangkat ini untuk kiriman ini."}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

/**
 * Selisih SATU baris terhadap jumlah yang dikirim di baris itu, `null` bila sama persis
 * atau bila isiannya belum berupa angka.
 *
 * Angkanya dari `@anekasnack/calc`, bukan pengurangan di layar — aturan yang sama dengan
 * selisih opname di layar gudang.
 *
 * **Sengaja per BARIS, bukan per (produk, kondisi) seperti di kartu riwayat.** Dua kardus
 * berisi produk yang sama akan digabung `computeCargoVariances` menjadi satu selisih, dan
 * selisih gabungan yang dicetak di bawah KEDUA isiannya akan dibaca dua kali besarnya oleh
 * siapa pun yang sedang menghitung. Yang dikatakan di sini adalah hal yang benar tentang
 * kardus yang sedang dibuka sales; penggabungannya urusan backend.
 */
function selisihBaris(item: PackingListItem, draf: string): number | null {
  const angka = Number(draf);
  // Isian KOSONG bukan nol: baris yang belum disentuh tidak sedang mengklaim apa pun, dan
  // "60 pcs kurang" yang muncul sebelum sales sempat mengetik adalah peringatan palsu.
  if (draf.trim() === "" || !Number.isInteger(angka) || angka < 0) return null;

  const [selisih] = cargoVarianceLines(
    [{ productId: item.productId, condition: item.condition, qty: item.qty }],
    [{ productId: item.productId, condition: item.condition, qty: angka }],
  );
  return selisih?.variance ?? null;
}

function KartuAmbil({
  shipment,
  namaProduk,
}: {
  shipment: CargoShipment;
  namaProduk: (productId: string) => string;
}) {
  // Diisi awal dari packing list: paling sering benar, dan sales cukup mengoreksi yang
  // meleset alih-alih mengetik ulang seluruh kiriman di depan petugas loket.
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(shipment.items.map((i) => [i.id ?? i.productId, String(i.qty)])),
  );
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);

  /**
   * Draf = angka yang SEDANG diketik di kartu ini, dihitung dari isian di layar dan bukan
   * dari sumber lain. Baris bernilai nol tidak ikut dicacah karena ia juga tidak ikut
   * terkirim (lihat `terima` di bawah) — bar yang menghitungnya akan menjanjikan barang
   * yang tak pernah masuk dokumen.
   */
  const drafPcs = shipment.items
    .map((item) => Number(qty[item.id ?? item.productId] ?? 0))
    .filter((n) => Number.isInteger(n) && n > 0);
  const totalPcs = drafPcs.reduce((sum, n) => sum + n, 0);

  // Dihitung SEKALI lalu dipakai di dua tempat — keterangan di bawah tiap stepper dan
  // keterangan di bawah isian catatan. Dua perhitungan untuk satu angka yang sama pasti
  // menyimpang suatu hari, dan yang menyimpang diam-diam adalah angka selisih.
  const selisihPerBaris = shipment.items.map((item) =>
    selisihBaris(item, qty[item.id ?? item.productId] ?? ""),
  );
  const jumlahBerselisih = selisihPerBaris.filter((s) => s !== null && s !== 0).length;

  const terima = () => {
    setError(null);
    setSukses(null);
    const receivedItems = shipment.items
      .map((item) => ({
        productId: item.productId,
        qty: Number(qty[item.id ?? item.productId] ?? 0),
        condition: item.condition,
      }))
      // Baris bernilai nol DIBUANG, bukan dikirim: `@Positive` di backend menolaknya, dan
      // "tidak diterima sama sekali" memang paling jujur dinyatakan dengan ketiadaan baris.
      .filter((item) => Number.isInteger(item.qty) && item.qty > 0);

    try {
      // `null` bila kosong, BUKAN string kosong: kartu riwayat merender label "Catatan Anda
      // saat mengambil" begitu field-nya terisi, dan `""` yang tersimpan melahirkan judul
      // catatan yang di bawahnya tidak ada apa-apa. Pola yang sama dipakai label kemasan
      // di layar Titipan.
      ambilCargo({ shipmentId: shipment.id, receivedItems, notes: catatan.trim() || null });
      // Catatan DIKOSONGKAN, sedangkan isian jumlah di atas sengaja tidak — dan bedanya
      // bukan selera: isian jumlah lahir sudah terisi dari packing list, jadi mengosongkannya
      // menyisakan deretan kotak kosong yang terbaca seperti draf yang hilang. Catatan lahir
      // kosong, dan kalimat yang tertinggal di kotak yang masih bisa diketik terbaca seperti
      // kalimat yang belum terkirim — padahal ia sudah menempel di dokumen dan sejak detik
      // ini rumahnya adalah kartu riwayat.
      setCatatan("");
      setSukses("Penerimaan tercatat. Stok van bertambah begitu terkirim.");
    } catch (err) {
      setError(
        err instanceof FieldMutationError ? err.message : "Penerimaan gagal dicatat. Coba lagi.",
      );
    }
  };

  return (
    <Card>
      <View className="flex-row items-center gap-3.5">
        <IconBadge icon="truck" tone="warning" />
        <View className="flex-1 gap-0.5">
          <Text size="lg" className="font-bold text-foreground">
            {shipment.docNo}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            {shipment.expedition ?? "Ekspedisi tidak dicatat"}
            {shipment.trackingNo ? ` · ${shipment.trackingNo}` : ""}
          </Text>
          {shipment.shippedAt ? (
            <Text size="xs" className="text-muted-foreground">
              Dikirim {formatDateTime(shipment.shippedAt, shipment.createdTz)}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Catatan gudang duduk SEBELUM isian, bukan di kaki kartu: "kardus B basah" atau
          "sanjai diganti balado" adalah hal yang mengubah cara sales menghitung, dan
          keterangan yang baru terbaca setelah angkanya diketik datang terlambat. */}
      <CatatanGudang catatan={shipment.notes} />

      <View className="gap-3 border-border border-t pt-3">
        {shipment.items.map((item, i) => {
          const key = item.id ?? item.productId;
          const selisih = selisihPerBaris[i] ?? null;
          return (
            <View key={key} className="gap-1.5">
              {/* Nama produk lebih dulu, dan itu bukan hiasan: isian di bawahnya diisi sales
                  sambil menghitung isi kardus di depan petugas loket. "Kardus A-01 · 60 pcs
                  dikirim" tidak memberitahunya barang APA yang sedang ia hitung, sehingga
                  angka yang diketiknya bisa mendarat di baris produk yang salah tanpa ada
                  satu pun yang terlihat keliru di layar. */}
              <Text size="sm" className="font-medium text-foreground">
                {namaProduk(item.productId)}
              </Text>
              <View className="flex-row flex-wrap items-center gap-2">
                <Text size="xs" className="text-hint">
                  {item.packageLabel ? `${item.packageLabel} · ` : ""}
                  {formatNumber(item.qty)} pcs dikirim
                </Text>
                {/* Kondisi disebut HANYA bila bukan `GOOD`, sama dengan kartu riwayat dan
                    kartu titipan: menuliskan "Bagus" di setiap baris menenggelamkan kata yang
                    benar-benar menuntut perhatian di antara belasan kata yang tidak. */}
                {item.condition !== "GOOD" ? (
                  <Chip
                    label={LABEL_KONDISI[item.condition]}
                    tone={item.condition === "SPOILED" ? "danger" : "warning"}
                  />
                ) : null}
              </View>
              {/* TANPA `maks`, dan itu koreksi atas anggapan yang salah: server TIDAK pernah
                  menolak jumlah terima yang melebihi surat jalan — `pickup()` hanya memeriksa
                  status kiriman, status trip, dan keberadaan produknya. Sejak selisihnya
                  diposting sebagai movement ADJUSTMENT ber-`refType` CARGO_PICKUP, angka yang
                  lebih besar bahkan bukan lagi data yang ditoleransi melainkan data yang
                  DICARI gudang saat opname.

                  Batas atas di sini hanya memindahkan kesalahannya: sales yang menghitung 62
                  pcs dari kardus bertuliskan 60 akan mencatat 60 — angka yang ia tahu keliru —
                  dan selisih yang sesungguhnya lenyap tanpa jejak. */}
              <StepperJumlah
                nilai={qty[key] ?? ""}
                onUbah={(t) => setQty((lama) => ({ ...lama, [key]: t }))}
                accessibilityLabel="Jumlah diterima"
              />
              {/* Selisih DIKATAKAN selagi diketik, tidak dihadang: ia kejadian wajar (isi
                  kardus meleset dari surat jalan), dan sales sedang berdiri di depan petugas
                  loket — dialog konfirmasi maupun catatan wajib hanya menahan orang yang
                  sedang benar. Bernada peringatan supaya salah ketik satu digit tetap
                  terlihat sebelum dikirim. */}
              {selisih !== null && selisih !== 0 ? (
                <Text size="xs" className="text-warning-strong">
                  {formatNumber(Math.abs(selisih))} pcs {selisih > 0 ? "lebih" : "kurang"} dari
                  surat jalan
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>

      {/* Catatan duduk SETELAH seluruh baris dan SEBELUM tombol: yang membuat sales ingin
          menulis sesuatu adalah apa yang baru saja dihitungnya, jadi isian yang mendahului
          angka-angka itu akan diisi sebelum ada yang bisa diceritakan.

          **Selalu terlihat, tidak dimunculkan hanya saat ada selisih.** Isian yang muncul
          dan hilang mengikuti angka di atasnya akan lenyap tepat ketika sales mengoreksi
          steppernya kembali cocok — membawa serta kalimat yang sudah diketiknya, tanpa satu
          pun tanda bahwa ada yang hilang. Lagi pula catatan yang berguna tidak selalu soal
          selisih: "kardus penyok tapi isi lengkap" ditulis saat angkanya justru cocok.
          Yang berubah saat ada selisih adalah KETERANGANNYA, bukan keberadaan isiannya.

          Tetap OPSIONAL dalam keadaan apa pun — ia tidak pernah ikut menentukan tombol
          Terima. Selisih di sini kejadian wajar (human error gudang) dan sales sedang
          berdiri di depan petugas loket; catatan wajib hanya menahan orang yang sedang
          benar. Itu sebabnya kata "opsional" ada di label, bukan hanya tersirat. */}
      <View className="gap-1.5 border-border border-t pt-3">
        {/* BANYAK BARIS, tidak seperti isian lain di aplikasi ini. Isinya kalimat bebas —
            "Kardus A-01 basah, isinya kurang 2 pcs" — dan justru catatan yang menjelaskan
            selisih yang paling panjang. Pada isian satu baris kalimat itu menggulir MENDATAR:
            sales tidak bisa membaca ulang apa yang baru ditulisnya sebelum menekan Terima,
            padahal inilah satu-satunya kalimat di dokumen yang tak bisa diperbaiki setelah
            terkirim. Label kemasan di layar Titipan tetap satu baris karena isinya memang
            pendek ("Kardus A-01"). */}
        <Input
          label="Catatan pengambilan (opsional)"
          icon="edit-3"
          placeholder="mis. Kardus A-01 basah, isinya kurang 2 pcs"
          accessibilityLabel="Catatan pengambilan"
          multiline
          value={catatan}
          onChangeText={setCatatan}
        />
        {jumlahBerselisih > 0 ? (
          <Text size="xs" className="text-warning-strong">
            {formatNumber(jumlahBerselisih)} baris berselisih dari surat jalan. Bila Anda tahu
            sebabnya, tulis di sini — gudang membacanya saat opname. Boleh juga dikosongkan.
          </Text>
        ) : (
          <Text size="xs" className="text-muted-foreground">
            Dibaca gudang bersama kiriman ini. Boleh dikosongkan.
          </Text>
        )}
      </View>

      {error ? <Banner tone="danger" message={error} /> : null}
      {sukses ? <Banner tone="success" message={sukses} /> : null}

      {/* Menyebut BERAPA yang belum tersimpan, tepat sebelum tombolnya. Isian di atas
          diisi awal dari packing list, jadi yang terlihat di layar SUDAH berupa angka —
          dan angka yang terlihat mudah disangka angka yang tercatat.

          Hilang begitu penerimaan tercatat: isiannya sengaja tidak dikosongkan (sales
          masih perlu melihat apa yang barusan dikirimkannya), dan bar yang tetap berbunyi
          "belum tersimpan" setelah itu adalah bar yang berbohong. Draf kosong juga tidak
          menghasilkan bar berbunyi "0". */}
      {!sukses && drafPcs.length > 0 ? (
        <BarRingkasan
          icon="package"
          tone="warning"
          judul={`${formatNumber(drafPcs.length)} baris · ${formatNumber(totalPcs)} pcs belum tersimpan`}
          keterangan="Baru tercatat setelah Anda menekan tombol di bawah."
        />
      ) : null}

      <Button label="Terima kiriman" iconLeft="download" onPress={terima} />
      <Text size="xs" className="text-muted-foreground">
        Barang yang tidak muat di van dititipkan lewat tab Titipan sebagai dokumen tersendiri.
      </Text>
    </Card>
  );
}
