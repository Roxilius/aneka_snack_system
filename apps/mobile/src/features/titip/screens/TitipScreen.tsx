import { useState } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { TITIP_PLACE_TYPES } from "@anekasnack/constants";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import type {
  Product,
  StockCondition,
  StockTitip,
  StockTitipItem,
  TitipPlaceType,
} from "@anekasnack/types";
import { sisaTitipItem } from "@/src/db/mappers/field-docs.mapper";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { ConfirmDialog } from "@/src/shared/ui/ConfirmDialog";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { IconBadge } from "@/src/shared/ui/IconBadge";
import { Input } from "@/src/shared/ui/Input";
import { StepperJumlah } from "@/src/shared/ui/StepperJumlah";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { ProductPicker } from "@/src/shared/ui/ProductPicker";
import { useCurrentTrip, useProdukKatalog, useStockTitips } from "../hooks";
import { ambilTitipan, FieldMutationError, titipkanBarang } from "../mutations";
import {
  ChipKondisi,
  IsiTitipan,
  judulIsiTitipan,
  ringkasJumlahTitip,
} from "../components/IsiTitipan";
import { PemilihKondisi } from "@/src/shared/ui/PemilihKondisi";
import { AksiMassalDraf } from "../components/AksiMassalDraf";
import { labelProduk } from "@/src/shared/lib/product-label";

/**
 * Titip & ambil titipan (§6.4).
 *
 * **Titip = parkir stok, BUKAN konsinyasi**: barangnya tidak dijual, dan bertahan
 * lintas-trip. Karena itu daftar di bawah TIDAK disaring per trip — titipan yang belum
 * diambil tetap terlihat setelah tripnya ditutup (UC-O-17 Alt-A). Barang perusahaan yang
 * masih berada di tempat orang lain tidak boleh hilang dari layar hanya karena tripnya
 * selesai; justru itu yang perlu diingat sales saat melewati loket yang sama bulan depan.
 *
 * Draf penitipan di sini ber-BARIS seperti packing list gudang: **beberapa baris untuk
 * produk yang SAMA adalah bentuk yang benar** (dua kardus), dan penggabungannya jadi
 * movement per (produk, kondisi) urusan backend. Menggabungkan di layar menghapus label
 * kemasan yang justru jadi alasan packing list ada.
 *
 * **Produk dipilih BANYAK sekaligus**, lalu jumlah, label kemasan, dan kondisi tiap baris
 * dibaca di daftar draf. `POST /stock/titips` memang menerima `items[]` sekali kirim, jadi
 * alur lama (pilih → isi jumlah → Tambah, diulang) memperlambat layarnya saja.
 *
 * **Kondisi milik BARIS, bukan form** (keputusan owner, 20 Agu 2026). Sebelumnya ada satu
 * pemilih kondisi di form yang berlaku untuk semua produk yang ditambahkan sesudahnya —
 * dan penitipan yang lazim justru campuran: lima kardus bagus karena van penuh, dua kardus
 * rusak yang mau dikeluarkan dari van di loket yang sama. Alasan lengkapnya di
 * `shared/ui/PemilihKondisi`.
 *
 * **Campuran sah, tapi seragam yang lazim** — dan dua hal di draf mengikuti kenyataan itu
 * tanpa mencabut kendali per baris: baris baru MEWARISI kondisi baris terakhir, dan sejak
 * baris kedua ada kendali yang menyetel seluruh baris sekaligus
 * (`components/AksiMassalDraf`). Keduanya pintasan; yang menentukan tetap kondisi di
 * barisnya masing-masing.
 *
 * **Dua daftar di bawah dipendekkan, bukan dipotong diam-diam.** Riwayat "Sudah diambil"
 * dibatasi `BATAS_RIWAYAT` kartu terbaru dan judul bagiannya menyebut berapa yang
 * disembunyikan; baris yang sudah habis di dalam kartu titipan aktif dilipat tertutup
 * dengan jumlahnya tertulis di judul lipatan. Yang disembunyikan tanpa disebut jumlahnya
 * terbaca sebagai data yang hilang, dan itu kerusakan yang lebih mahal daripada layar
 * panjang.
 */

const LABEL_TEMPAT: Record<TitipPlaceType, string> = {
  LOKET: "Loket ekspedisi",
  OUTLET: "Outlet",
  OTHER: "Lainnya",
};

/**
 * Berapa kartu riwayat yang tampil sebelum sisanya dilipat.
 *
 * Titipan tidak pernah dihapus dari cache dan tidak disaring per trip (lihat docblock di
 * atas), jadi daftar "Sudah diambil" bertambah selamanya — setelah beberapa bulan ia
 * satu-satunya isi layar, dan bagian "Masih dititipkan" yang justru menuntut tindakan
 * terdorong ke atas oleh riwayat yang tak seorang pun gulir sampai habis.
 *
 * Lima, bukan tiga atau sepuluh: yang dicari sales di riwayat adalah kunjungan terakhirnya
 * ke tempat yang sedang dilewatinya, dan itu hampir selalu ada di beberapa dokumen terakhir.
 * Angkanya sengaja berdiri sendiri di sini supaya bisa diubah tanpa membaca layarnya.
 */
const BATAS_RIWAYAT = 5;

/**
 * Baris draf — sengaja BUKAN `StockTitipItem`.
 *
 * `qty` di sini STRING, mengikuti `StepperJumlah`: isian yang sedang dikosongkan pengguna
 * harus boleh kosong selagi diketik. Arti string kosong ditetapkan di layar ini — sama
 * dengan nol, dan nol tidak ikut terkirim. Bentuk dokumennya baru dirakit saat Simpan.
 *
 * Identitasnya POSISI dalam daftar, bukan `productId`: dua kardus produk yang sama adalah
 * dua baris yang sah, jadi id produk tidak pernah bisa menjadi kunci di sini.
 *
 * `condition` tetap menjadi milik BARIS — dan sejak pemilihnya pindah ke tiap baris, ia
 * satu-satunya tempat kondisi hidup. Bentuk inilah yang membuat pagar stok di usecase
 * (saldo per PRODUK+KONDISI) bisa dijalankan: satu dokumen boleh memuat dua kondisi
 * berbeda untuk produk yang sama, dan keduanya diperiksa terhadap saldonya masing-masing.
 */
interface BarisTitip {
  productId: string;
  productName: string;
  condition: StockCondition;
  packageLabel: string;
  qty: string;
}

export function TitipScreen() {
  const { data: trip } = useCurrentTrip();
  const { bersisa, data: semua } = useStockTitips();
  // Katalog dibaca DI SINI lalu dioperkan: `ProductPicker` tinggal di `shared/ui` karena
  // dipakai dua fitur, dan lapisan itu tidak boleh mengimpor `db/`.
  const katalog = useProdukKatalog();
  const [baris, setBaris] = useState<BarisTitip[]>([]);
  const [namaTempat, setNamaTempat] = useState("");
  const [jenisTempat, setJenisTempat] = useState<TitipPlaceType>("LOKET");
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);
  const [dialogKosongkan, setDialogKosongkan] = useState(false);
  const [riwayatPenuh, setRiwayatPenuh] = useState(false);

  /**
   * Yang benar-benar akan tersimpan — bukan seluruh baris draf.
   *
   * Produk masuk draf dengan jumlah 0 (memilihnya baru menyatakan "kemasan ini ikut",
   * belum berapa isinya), dan baris bernilai nol DIBUANG sebelum dikirim: schema payload
   * menolak `qty` nol, dan "tidak jadi dititipkan" memang paling jujur dinyatakan dengan
   * ketiadaan baris. Ringkasan dan tombol Simpan menghitung dari SINI.
   */
  const siap = baris
    .map((b) => ({ ...b, qty: Number(b.qty) }))
    .filter((b) => Number.isInteger(b.qty) && b.qty > 0);
  const totalPcs = siap.reduce((sum, b) => sum + b.qty, 0);
  const belumDiisi = baris.length - siap.length;

  /**
   * Kondisi yang dipakai SELURUH baris draf, atau `null` bila campuran.
   *
   * Dipakai kendali massal untuk menandai tombol mana yang sudah berlaku menyeluruh.
   * Draf kosong dianggap campuran (`null`) — kendalinya memang tidak dipasang saat itu,
   * tapi menjawab "semuanya GOOD" untuk himpunan kosong adalah jawaban yang tidak benar.
   */
  const kondisiSeragam =
    baris.length > 0 && baris.every((b) => b.condition === baris[0].condition)
      ? baris[0].condition
      : null;

  /**
   * Riwayat: DIBATASI, dan sisanya dibuka atas permintaan.
   *
   * Urutannya sudah terbaru-di-atas dari DAO (`titipsQuery` meng-`orderBy` `titipedAt`
   * menurun), jadi memotong dari depan benar-benar menyisakan yang terbaru — layar tidak
   * mengurutkan ulang. Yang perlu diketahui pembacanya: "terbaru" di sini berarti paling
   * baru DITITIPKAN, bukan paling baru diambil; waktu pengambilan tidak ikut tersimpan di
   * dokumen titipnya, jadi mengurutkan dengannya mustahil tanpa mengubah cache.
   */
  const sudahDiambil = semua.filter((t) => t.status === "PICKED_UP");
  const riwayatTampil = riwayatPenuh ? sudahDiambil : sudahDiambil.slice(0, BATAS_RIWAYAT);
  const riwayatTersembunyi = sudahDiambil.length - riwayatTampil.length;

  /** Perubahan satu baris draf. Satu tempat untuk ketiganya (kondisi, label, jumlah) —
   *  tiga `map` yang hampir sama adalah tiga kesempatan salah menulis indeksnya. */
  const ubahBaris = (indeks: number, ubahan: Partial<BarisTitip>) =>
    setBaris((lama) => lama.map((b, i) => (i === indeks ? { ...b, ...ubahan } : b)));

  /**
   * Centang = produk itu ADA di draf. Kondisi tetap milik BARIS dan diubah di barisnya
   * (lihat `shared/ui/PemilihKondisi`); yang ditetapkan di sini hanya nilai AWALNYA.
   *
   * **Baris baru MEWARISI kondisi baris terakhir**, bukan selalu lahir `GOOD`. Campuran
   * memang bentuk yang sah di layar ini, tapi ia bukan yang lazim: penitipan yang wajar
   * seragam — lima kardus bagus karena van penuh, atau lima kardus rusak yang dikeluarkan
   * dari van sekaligus. Dengan baku `GOOD`, kasus kedua menuntut satu ketukan tambahan per
   * kardus untuk memilih hal yang persis sama dengan kardus sebelumnya. Draf kosong tidak
   * punya yang bisa diwarisi, jadi barisnya lahir `GOOD`.
   *
   * Perilaku ini DIKATAKAN di keterangan draf: kondisi yang "mengikuti yang tadi" tanpa
   * disebut terbaca seperti pilihan yang tidak tersimpan.
   *
   * Melepas centang membuang SELURUH baris produk itu, termasuk kardus keduanya: centang
   * hanya bisa menyatakan ada-tidaknya, dan membiarkan satu baris tertinggal akan membuat
   * kotak yang sudah kosong tetap tampak tercentang. Baris tunggal tetap bisa dihapus
   * satu per satu lewat tombol × di daftar draf.
   */
  const ubahPilihan = (produk: Product, terpilih: boolean) => {
    setError(null);
    setBaris((lama) =>
      terpilih
        ? [
            ...lama,
            // TIDAK digabung dengan baris produk yang sama — dua kardus tetap dua baris.
            {
              productId: produk.id,
              productName: produk.name,
              // `.at(-1)` dan bukan indeks panjang-1: pada draf kosong ia mengembalikan
              // `undefined` alih-alih menuntut pemeriksaan panjang lebih dulu.
              condition: lama.at(-1)?.condition ?? "GOOD",
              packageLabel: "",
              qty: "0",
            },
          ]
        : lama.filter((b) => b.productId !== produk.id),
    );
  };

  /**
   * Setel kondisi SELURUH baris sekaligus — pintasan, bukan pengganti kendali per baris.
   *
   * Ia menimpa pilihan tiap baris tanpa dialog: yang hilang hanya kondisi, dan
   * mengembalikannya cukup satu ketukan di baris yang bersangkutan. Bandingkan dengan
   * "Kosongkan draf" di bawah, yang membuang jumlah dan label kemasan yang sudah diketik
   * dan karena itu memang lewat konfirmasi.
   */
  const setelKondisiSemua = (kondisi: StockCondition) => {
    setError(null);
    setBaris((lama) => lama.map((b) => ({ ...b, condition: kondisi })));
  };

  const titipkan = () => {
    setError(null);
    setSukses(null);
    if (!trip?.vanLocationId) {
      setError("Trip belum punya lokasi van; penitipan belum bisa dicatat.");
      return;
    }
    /*
     * Nama tempat dijaga DI SINI, bukan lewat `disabled` tombol.
     *
     * Layar ini sudah memilih pola "tombol tetap hidup, sebabnya dikatakan" (lihat
     * keterangan `belumDiisi` di bawah): tombol yang mati tanpa keterangan membuat pengguna
     * menyangka drafnya rusak, dan isian yang salah ada di bagian layar yang berbeda dari
     * tombolnya.
     *
     * Tanpa pagar ini yang menolak adalah skema payload di usecase — penolakan yang benar,
     * tapi datang dari lapisan yang tak tahu isian ini bernama "Nama tempat" di layar.
     */
    if (namaTempat.trim() === "") {
      setError(
        "Isi Nama tempat dulu — server membuatkan tempat penitipannya dari nama ini, jadi penitipan tanpa nama tak punya tujuan yang bisa dicatat.",
      );
      return;
    }
    try {
      titipkanBarang({
        sourceLocationId: trip.vanLocationId,
        titipPlace: { name: namaTempat.trim(), type: jenisTempat },
        // Bentuk dokumennya dirakit di sini, bukan disimpan sejak awal: draf memegang
        // `qty` sebagai string selagi diketik, sedangkan `StockTitipItem` memegang angka.
        items: siap.map<StockTitipItem>((b) => ({
          packageLabel: b.packageLabel.trim() || null,
          packageType: "KARDUS",
          productId: b.productId,
          productName: b.productName,
          condition: b.condition,
          qty: b.qty,
        })),
      });
      setBaris([]);
      setNamaTempat("");
      setSukses("Penitipan tercatat. Stok van berkurang begitu terkirim.");
    } catch (err) {
      setError(
        err instanceof FieldMutationError ? err.message : "Penitipan gagal dicatat. Coba lagi.",
      );
    }
  };

  return (
    <Screen>
      <Card>
        <Text size="lg" className="font-bold text-foreground">
          Titipkan barang
        </Text>

        <View className="gap-1.5">
          <Input
            label="Nama tempat"
            icon="map-pin"
            placeholder="mis. Loket Sentral Bireuen"
            value={namaTempat}
            onChangeText={setNamaTempat}
          />
          <Text size="xs" className="text-muted-foreground">
            Tempat tak perlu didaftarkan lebih dulu — server membuatkannya dari nama ini.
          </Text>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {TITIP_PLACE_TYPES.map((t) => (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityState={{ selected: jenisTempat === t }}
              onPress={() => setJenisTempat(t)}
              className={`rounded-full px-3.5 py-2 ${
                jenisTempat === t ? "bg-primary" : "bg-muted"
              }`}
            >
              <Text
                size="sm"
                className={`font-semibold ${
                  jenisTempat === t ? "text-primary-foreground" : "text-foreground"
                }`}
              >
                {LABEL_TEMPAT[t]}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Tidak ada pemilih kondisi di sini lagi — ia turun ke tiap baris draf. */}

        <ProductPicker
          products={katalog}
          multi
          terpilihIds={baris.map((b) => b.productId)}
          onUbah={ubahPilihan}
        />

        {/* Draf TIDAK dibungkus kotak sendiri di dalam kartu — kotak-dalam-kotak membuat
            kartunya terbaca sebagai dua kartu yang kebetulan bertumpuk. Yang memisahkannya
            dari isian di atas cukup garis tipis. */}
        {baris.length > 0 ? (
          <View className="gap-4 border-border border-t pt-3.5">
            {/* Menyebut sekali bahwa kondisi diisi per kemasan. Tanpa kalimat ini, pengguna
                yang terbiasa dengan pemilih lama di form akan mencarinya di atas dan
                menyimpulkan pilihannya hilang, bukan pindah.

                Kalimat kedua menyebut PEWARISAN kondisi baris baru. Perilaku yang tidak
                dikatakan hanya bisa disimpulkan dari layar, dan simpulan yang paling mudah
                diambil dari kemasan kedua yang lahir "Rusak" adalah bahwa pilihannya tidak
                tersimpan per baris — persis kebalikan dari yang sebenarnya terjadi. */}
            <Text size="xs" className="text-hint">
              Kondisi diisi per kemasan — satu penitipan boleh memuat kardus bagus dan kardus
              rusak sekaligus. Kemasan yang baru ditambahkan mengikuti kondisi kemasan
              sebelumnya, dan tetap bisa diubah sendiri-sendiri.
            </Text>

            {/* Kendali massal muncul hanya sejak baris KEDUA — di atas satu baris ia cuma
                mengulang pemilih yang berdiri tepat di bawahnya. */}
            {baris.length > 1 ? (
              <AksiMassalDraf
                jumlahBaris={baris.length}
                kondisiSeragam={kondisiSeragam}
                onSetelKondisi={setelKondisiSemua}
                onKosongkan={() => setDialogKosongkan(true)}
              />
            ) : null}
            {baris.map((b, i) => (
              <View key={`${b.productId}-${i}`} className="gap-1.5">
                <View className="flex-row items-center gap-2">
                  <Text size="sm" className="flex-1 font-semibold text-foreground">
                    {labelProduk(b.productName)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Hapus kemasan ${labelProduk(b.productName)}`}
                    hitSlop={10}
                    onPress={() => setBaris((lama) => lama.filter((_, idx) => idx !== i))}
                  >
                    <Feather name="x" size={18} className="text-danger-strong" />
                  </Pressable>
                </View>
                {/* Kondisi milik BARIS ini dan bisa diubah kapan saja — tidak perlu
                    menghapus kemasannya lalu memilih produknya ulang. */}
                <PemilihKondisi
                  nilai={b.condition}
                  onUbah={(kondisi) => ubahBaris(i, { condition: kondisi })}
                  untuk={labelProduk(b.productName)}
                />
                {/* Label diisi PER BARIS, bukan sekali di form: dua kardus produk yang sama
                    adalah dua baris yang sah, dan label yang dipakai bersama membuat
                    keduanya menunjuk kardus yang sama di packing list. */}
                <Input
                  icon="tag"
                  placeholder="Label kemasan (opsional) — mis. Kardus A-01"
                  accessibilityLabel={`Label kemasan ${labelProduk(b.productName)}`}
                  value={b.packageLabel}
                  onChangeText={(teks) => ubahBaris(i, { packageLabel: teks })}
                />
                <StepperJumlah
                  nilai={b.qty}
                  onUbah={(nilai) => ubahBaris(i, { qty: nilai })}
                  accessibilityLabel={`Jumlah dititipkan ${labelProduk(b.productName)}`}
                />
              </View>
            ))}
            {/* Menyebut BERAPA yang belum tersimpan — pola bar aksi lengket layar draf web.
                Dihitung dari baris yang benar-benar akan terkirim, bukan dari panjang draf. */}
            {siap.length > 0 ? (
              <Text size="xs" className="text-hint">
                {formatNumber(siap.length)} kemasan · {formatNumber(totalPcs)} pcs belum tersimpan
              </Text>
            ) : null}
            {/* Kenapa tombol di bawah bisa mati padahal daftarnya tidak kosong. */}
            {belumDiisi > 0 ? (
              <Text size="xs" className="text-hint">
                {formatNumber(belumDiisi)} kemasan masih berjumlah 0 dan tidak akan ikut
                tersimpan. Isi jumlahnya, atau hapus barisnya.
              </Text>
            ) : null}
          </View>
        ) : null}

        {error ? <Banner tone="danger" message={error} /> : null}
        {sukses ? <Banner tone="success" message={sukses} /> : null}

        <Button
          label="Simpan penitipan"
          iconLeft="archive"
          disabled={siap.length === 0}
          onPress={titipkan}
        />
      </Card>

      <View className="gap-2">
        <SectionTitle
          judul="Masih dititipkan"
          keterangan="Tetap tampil setelah trip ditutup — barangnya masih di tempat orang lain"
        />
        {bersisa.length === 0 ? (
          <EmptyState icon="archive" pesan="Tidak ada titipan yang menunggu diambil." />
        ) : (
          bersisa.map((t) => <KartuTitipan key={t.id} titip={t} />)
        )}
      </View>

      {sudahDiambil.length > 0 ? (
        <View className="gap-2">
          {/* Judul bagian MENYEBUT berapa yang disembunyikan, bukan menyerahkannya pada
              tombol polos di bawah daftar. Daftar yang terpotong diam-diam terbaca sebagai
              riwayat yang hilang — dan riwayat yang hilang adalah persis kekhawatiran yang
              membuat sales berhenti memercayai angka di layar ini. */}
          <SectionTitle
            judul="Sudah diambil"
            keterangan={
              riwayatTersembunyi > 0
                ? `${formatNumber(BATAS_RIWAYAT)} terbaru ditampilkan; ${formatNumber(riwayatTersembunyi)} titipan lama disembunyikan, tidak dihapus.`
                : "Isinya tetap disebut — riwayat tanpa barangnya hanya menyebut tempat yang pernah disinggahi"
            }
            aksi={
              sudahDiambil.length > BATAS_RIWAYAT ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: riwayatPenuh }}
                  hitSlop={8}
                  onPress={() => setRiwayatPenuh((t) => !t)}
                  className="flex-row items-center gap-1.5 pt-0.5"
                >
                  <Text size="xs" className="font-semibold text-primary">
                    {riwayatPenuh
                      ? "Ringkas"
                      : `Lihat ${formatNumber(riwayatTersembunyi)} lagi`}
                  </Text>
                  <Feather
                    name={riwayatPenuh ? "chevron-up" : "chevron-down"}
                    size={14}
                    className="text-primary"
                  />
                </Pressable>
              ) : undefined
            }
          />
          {riwayatTampil.map((t) => (
            <KartuRiwayat key={t.id} titip={t} />
          ))}
        </View>
      ) : null}

      <ConfirmDialog
        visible={dialogKosongkan}
        merusak
        judul="Kosongkan draf penitipan?"
        // Pesannya menyebut APA yang hilang, dengan angkanya. "Yakin?" tidak menambah apa
        // pun bagi orang yang baru saja menekan tombolnya, sedangkan jumlah kemasan dan pcs
        // adalah satu-satunya cara ia tahu apakah yang akan dibuang benar draf yang
        // dimaksudnya — label kemasan yang sudah diketik tidak bisa dikembalikan.
        //
        // Kedua angka disebut dengan LINGKUPNYA masing-masing: kemasan menghitung seluruh
        // baris draf, pcs hanya yang sudah terisi. Ditulis berdampingan tanpa keterangan,
        // "8 kemasan (0 pcs)" pada draf yang jumlahnya belum diisi terbaca sebagai hitungan
        // yang rusak, bukan sebagai draf yang memang belum diisi.
        pesan={`${formatNumber(baris.length)} kemasan di draf dibuang, termasuk ${formatNumber(totalPcs)} pcs yang sudah terisi dan label kemasannya. Belum ada yang tersimpan, jadi tidak ada stok yang berubah — tapi isian yang sudah diketik tidak bisa dikembalikan.`}
        labelKonfirmasi="Kosongkan draf"
        onKonfirmasi={() => {
          setBaris([]);
          setError(null);
          setDialogKosongkan(false);
        }}
        onBatal={() => setDialogKosongkan(false)}
      />
    </Screen>
  );
}

/** Pengambilan boleh SEBAGIAN; sisa berapa pun membuat dokumennya tetap terbuka. */
function KartuTitipan({ titip }: { titip: StockTitip }) {
  const [ambil, setAmbil] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);
  const [habisTerbuka, setHabisTerbuka] = useState(false);

  /*
   * Dua kelompok, dan yang HABIS tidak dibuang — hanya DILIPAT.
   *
   * Baris yang sudah terambil seluruhnya dulu hilang dari kartu, sehingga dokumen yang
   * separuh diambil terbaca seolah tidak pernah memuat barang itu — dan sales yang mencoba
   * mengingat "kardus B-02 sudah saya ambil belum?" tidak menemukan jawabannya di mana pun.
   * Ia tetap dipajang, hanya tanpa stepper: tak ada lagi yang bisa diambil darinya.
   *
   * Yang berubah: ia TERTUTUP secara baku, dan judul lipatannya menyebut berapa baris ada
   * di dalamnya. Kartu titipan aktif dibuka untuk satu alasan — mengambil barang yang masih
   * di sana — dan pada titipan lama yang tinggal satu kardus, deretan baris habis mendorong
   * satu-satunya stepper yang berguna ke luar layar. Pertanyaan "sudah saya ambil belum?"
   * tetap terjawab, hanya menuntut satu ketukan; angka di judulnya yang memberitahu bahwa
   * jawabannya memang ada di situ.
   */
  const menunggu = titip.items.filter((item) => sisaTitipItem(item) > 0);
  const habis = titip.items.filter((item) => sisaTitipItem(item) <= 0);
  const pcsSisa = menunggu.reduce((sum, item) => sum + sisaTitipItem(item), 0);

  const kirim = () => {
    setError(null);
    setSukses(null);
    const items = titip.items
      .map((item) => ({ titipItemId: item.id ?? "", qty: Number(ambil[item.id ?? ""] ?? 0) }))
      .filter((item) => item.titipItemId && Number.isInteger(item.qty) && item.qty > 0);

    if (items.length === 0) {
      setError("Isi jumlah yang diambil pada minimal satu kemasan.");
      return;
    }
    try {
      ambilTitipan({ titipId: titip.id, items });
      setAmbil({});
      setSukses("Pengambilan tercatat. Stok van bertambah begitu terkirim.");
    } catch (err) {
      setError(
        err instanceof FieldMutationError ? err.message : "Pengambilan gagal dicatat. Coba lagi.",
      );
    }
  };

  return (
    <Card>
      <View className="flex-row items-center gap-3.5">
        <IconBadge icon="archive" tone="warning" />
        <View className="flex-1 gap-0.5">
          <Text size="lg" className="font-bold text-foreground">
            {titip.titipPlaceName ?? "Tempat tidak dicatat"}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            Dititipkan {formatDateTime(titip.titipedAt, titip.createdTz)}
          </Text>
          {/* Isi kartu terbaca tanpa menggulir sampai ke bawah: yang ditanyakan sales saat
              melewati loket adalah berapa banyak barangnya yang masih tertinggal di sini. */}
          <Text size="xs" className="text-hint">
            {formatNumber(menunggu.length)} kemasan · {formatNumber(pcsSisa)} pcs masih di sini
          </Text>
        </View>
      </View>

      <View className="gap-3 border-border border-t pt-3">
        {menunggu.map((item) => {
          const sisa = sisaTitipItem(item);
          const key = item.id ?? item.productId;
          return (
            <View key={key} className="gap-1.5">
              <View className="flex-row items-center gap-2">
                <Text size="sm" className="flex-1 text-foreground">
                  {judulIsiTitipan(item)}
                </Text>
                {/* Sama seperti daftar riwayat: hanya kondisi yang menuntut perhatian. */}
                <ChipKondisi item={item} />
              </View>
              {/* Sisa DAN yang sudah diambil — "40 dari 100 sudah diambil" mustahil dibaca
                  dari sisa saja, dan itulah yang menandai kunjungan kedua ke tempat ini. */}
              <Text size="xs" className="text-muted-foreground">
                {ringkasJumlahTitip(item)}
              </Text>
              {/* `maks` diisi SISA yang benar-benar masih dititipkan: mengambil lebih dari
                  itu pasti ditolak server, dan stepper yang berhenti sendiri di batasnya
                  memberitahu batas itu tanpa perlu satu kalimat galat pun. */}
              <StepperJumlah
                nilai={ambil[key] ?? ""}
                onUbah={(t) => setAmbil((lama) => ({ ...lama, [key]: t }))}
                maks={sisa}
                accessibilityLabel={`Jumlah diambil dari ${labelProduk(item.productName)}`}
              />
            </View>
          );
        })}

        {habis.length > 0 ? (
          <View className="gap-2.5 border-border border-t pt-3">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: habisTerbuka }}
              accessibilityLabel={`Sudah diambil dari titipan ini, ${formatNumber(habis.length)} kemasan`}
              onPress={() => setHabisTerbuka((t) => !t)}
              hitSlop={6}
              // Tinggi sentuh dipaksa: judulnya satu baris teks kecil, dan target setinggi
              // huruf itu meleset terus di dalam van yang bergerak.
              style={{ minHeight: 44 }}
              className="flex-row items-center gap-2"
            >
              <Text size="xs" className="flex-1 text-hint">
                Sudah diambil dari titipan ini · {formatNumber(habis.length)} kemasan
              </Text>
              <Feather
                name={habisTerbuka ? "chevron-up" : "chevron-down"}
                size={16}
                className="text-decor"
              />
            </Pressable>
            {habisTerbuka ? <IsiTitipan items={habis} /> : null}
          </View>
        ) : null}
      </View>

      {error ? <Banner tone="danger" message={error} /> : null}
      {sukses ? <Banner tone="success" message={sukses} /> : null}

      <Button label="Ambil titipan" variant="outline" iconLeft="upload" onPress={kirim} />
    </Card>
  );
}

/**
 * Titipan yang sudah TUTUP — riwayat, tanpa satu pun aksi.
 *
 * Isinya tetap disebut lengkap. Kartu yang hanya memuat nama tempat dan tanggal menjawab
 * "pernahkah saya menitip di sini", padahal yang dipakai sales adalah "apa yang saya
 * titipkan dan berapa yang saya ambil kembali" — satu-satunya cara mencocokkan ingatannya
 * dengan pembukuan saat angka van tak sesuai. Datanya sudah ada di `items[]` yang ikut
 * tersimpan di cache; yang kurang selama ini hanya menampilkannya.
 */
function KartuRiwayat({ titip }: { titip: StockTitip }) {
  const totalPcs = titip.items.reduce((sum, item) => sum + item.qty, 0);

  return (
    <Card>
      <View className="flex-row items-center gap-3.5">
        <IconBadge icon="check" tone="success" size="sm" />
        <View className="flex-1 gap-0.5">
          <Text size="base" className="font-semibold text-foreground">
            {titip.titipPlaceName ?? "Tempat tidak dicatat"}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            Dititipkan {formatDateTime(titip.titipedAt, titip.createdTz)}
          </Text>
          <Text size="xs" className="text-hint">
            {formatNumber(titip.items.length)} kemasan · {formatNumber(totalPcs)} pcs, sudah
            kembali seluruhnya
          </Text>
        </View>
      </View>

      <View className="border-border border-t pt-3">
        <IsiTitipan items={titip.items} />
      </View>
    </Card>
  );
}
