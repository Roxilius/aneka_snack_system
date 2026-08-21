import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { EXPENSE_CATEGORIES } from "@anekasnack/constants";
import { formatCurrency, formatDateTime, groupDigits, parseCurrency } from "@anekasnack/format";
import type { Expense, ExpenseCategory } from "@anekasnack/types";
import { cn } from "@/src/shared/lib/cn";
import { LABEL_KATEGORI_BIAYA } from "@/src/shared/lib/expense-category";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { IconBadge } from "@/src/shared/ui/IconBadge";
import { Input } from "@/src/shared/ui/Input";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { useTripExpenses } from "../hooks";
import { catatBiaya, FieldMutationError } from "../mutations";

/**
 * Biaya trip (§12.1).
 *
 * **Tanpa tombol kamera.** Backend `POST /expenses` JSON-only dan `photoUrl` selalu null —
 * infrastruktur penyimpanan berkas belum ada sama sekali (utang bersama foto activity/FOC/
 * swap). Menawarkan pengambilan struk berarti menawarkan sesuatu yang pasti hilang; sales
 * akan mengira sudah menyimpan bukti yang sebenarnya tidak pernah terkirim.
 *
 * Rekap per kategori dihitung dari baris yang TAMPIL, bukan dari `summary` server — dan itu
 * disengaja: layar ini bekerja offline, dan angka yang berbeda dari daftar di bawahnya akan
 * terbaca sebagai kerusakan. Rekap resmi (`GET /expenses.summary`, dihitung `group by` di
 * database) adalah milik layar detail trip di web.
 *
 * Susunannya dua bagian berjudul, bukan satu kartu melayang di atas satu daftar berjudul:
 * yang di atas adalah tempat MENCATAT, yang di bawah tempat MEMERIKSA, dan keduanya dibuka
 * untuk alasan yang berbeda.
 */

/** Ikon per kategori — penanda yang bisa dikenali sekilas di riwayat yang panjang. */
const IKON_KATEGORI: Record<ExpenseCategory, keyof typeof Feather.glyphMap> = {
  FUEL: "droplet",
  FOOD: "coffee",
  TOLL: "navigation",
  PARKING: "square",
  LODGING: "home",
  CIGARETTE: "wind",
  OTHER: "more-horizontal",
};

export function ExpensesScreen() {
  const { data: expenses } = useTripExpenses();
  const [kategori, setKategori] = useState<ExpenseCategory>("FUEL");
  const [nominal, setNominal] = useState("");
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);

  const total = useMemo(() => expenses.reduce((sum, e) => sum + e.amount, 0), [expenses]);
  const belumTerkirim = expenses.filter((e) => !e.docNo).length;

  const simpan = () => {
    setError(null);
    setSukses(null);
    try {
      catatBiaya({
        category: kategori,
        amount: parseCurrency(nominal),
        notes: catatan.trim() || null,
      });
      setNominal("");
      setCatatan("");
      setSukses("Biaya tercatat. Terkirim sendiri begitu ada jaringan.");
    } catch (err) {
      // `FieldMutationError` sudah berpesan dalam bahasa yang bisa ditindaklanjuti sales;
      // kesalahan lain tidak, jadi jangan pajang isinya mentah-mentah.
      setError(
        err instanceof FieldMutationError ? err.message : "Biaya gagal dicatat. Coba lagi.",
      );
    }
  };

  return (
    <Screen>
      <View className="gap-2">
        <SectionTitle
          judul="Catat biaya"
          keterangan="Tersimpan di perangkat lebih dulu, lalu terkirim sendiri begitu ada jaringan."
        />
        <Card>
          <PilihanKategori nilai={kategori} onPilih={setKategori} />

          <Input
            label="Nominal"
            // Ikon menggambarkan PERISTIWANYA (pengeluaran), bukan mata uangnya. Lambang
            // dolar dilarang di seluruh aplikasi ini — lihat catatan di `shared/ui/IconBadge`.
            icon="credit-card"
            keyboardType="number-pad"
            placeholder="0"
            // Uang = INTEGER Rupiah. Pemisah ribuan hanya lapisan tampilan lewat
            // `@anekasnack/format`; yang disimpan tetap angka bulat.
            value={groupDigits(nominal)}
            onChangeText={(t) => setNominal(String(parseCurrency(t)))}
          />

          <Input
            label="Catatan (opsional)"
            icon="edit-3"
            placeholder="mis. isi bensin di Padang Panjang"
            value={catatan}
            onChangeText={setCatatan}
          />

          {error ? <Banner tone="danger" message={error} /> : null}
          {sukses ? <Banner tone="success" message={sukses} /> : null}

          <Button label="Simpan biaya" iconLeft="plus" onPress={simpan} />
        </Card>
      </View>

      <View className="gap-2">
        <SectionTitle
          judul="Riwayat"
          keterangan="Seluruh biaya pada trip ini"
          aksi={
            <View className="items-end">
              <Text size="xl" className="font-bold text-foreground">
                {formatCurrency(total)}
              </Text>
              <Text size="xs" className="text-hint">
                Total
              </Text>
            </View>
          }
        />

        {belumTerkirim > 0 ? (
          <Banner
            tone="info"
            icon="upload-cloud"
            message={`${belumTerkirim} biaya menunggu terkirim. Semuanya sudah tersimpan di perangkat.`}
          />
        ) : null}

        {expenses.length === 0 ? (
          <EmptyState
            icon="credit-card"
            pesan="Belum ada biaya tercatat pada trip ini. Yang Anda simpan di atas langsung muncul di sini, bahkan tanpa jaringan."
          />
        ) : (
          expenses.map((e) => <KartuBiaya key={e.id} expense={e} />)
        )}
      </View>
    </Screen>
  );
}

/**
 * Kategori sebagai pilihan yang TERLIHAT — pil ber-ikon, bukan daftar teks polos.
 *
 * Tujuh kategori muat dalam dua-tiga baris pil, jadi seluruhnya tampak sekaligus dan sales
 * cukup satu ketukan; dropdown menuntut tiga (buka, cari, pilih) sambil berdiri di pom
 * bensin. Ikonnya sama persis dengan yang muncul di riwayat di bawah, sehingga yang baru
 * dipilih bisa dikenali kembali tanpa membaca labelnya.
 *
 * Tiap pil bertinggi minimum 44 — ambang sentuh; pil setinggi teksnya saja meleset terus
 * di tangan yang memegang setir.
 */
function PilihanKategori({
  nilai,
  onPilih,
}: {
  nilai: ExpenseCategory;
  onPilih: (next: ExpenseCategory) => void;
}) {
  return (
    <View className="gap-1.5">
      <Text size="sm" className="font-semibold text-foreground">
        Kategori
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {EXPENSE_CATEGORIES.map((c) => {
          const terpilih = nilai === c;
          return (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityState={{ selected: terpilih, checked: terpilih }}
              accessibilityLabel={LABEL_KATEGORI_BIAYA[c]}
              onPress={() => onPilih(c)}
              style={{ minHeight: 44 }}
              className={cn(
                "flex-row items-center gap-2 rounded-full border px-3.5 py-2",
                terpilih ? "border-primary bg-primary" : "border-border bg-muted",
              )}
            >
              <Feather
                name={IKON_KATEGORI[c]}
                size={15}
                className={terpilih ? "text-primary-foreground" : "text-muted-foreground"}
              />
              <Text
                size="sm"
                className={cn(
                  "font-semibold",
                  terpilih ? "text-primary-foreground" : "text-foreground",
                )}
              >
                {LABEL_KATEGORI_BIAYA[c]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Satu biaya sebagai kartu berhirarki: lencana kategori menjawab "biaya apa", nominal
 * besar di kanan menjawab "berapa", dan sisanya — waktu, nomor dokumen, catatan — turun
 * menjadi baris redup.
 *
 * Catatan dipisah oleh garis, bukan disisipkan di antara waktu dan nominal: ia kalimat
 * bebas yang panjangnya tak bisa diduga, dan di tengah blok data ia mendorong nominal
 * keluar dari garis pandang yang pertama kali dicari mata.
 */
function KartuBiaya({ expense }: { expense: Expense }) {
  const terkirim = Boolean(expense.docNo);

  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-3.5">
        <IconBadge icon={IKON_KATEGORI[expense.category]} tone="netral" />

        <View className="flex-1 gap-0.5">
          <Text size="base" className="font-semibold text-foreground">
            {LABEL_KATEGORI_BIAYA[expense.category]}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            {/* Dokumen → ditampilkan memakai ZONA DOKUMEN, berlabel WIB/WITA/WIT. Sales lintas
                provinsi benar-benar berpindah zona, dan bon harus terbaca pada jam kejadiannya. */}
            {formatDateTime(expense.spentAt, expense.createdTz)}
            {terkirim ? ` · ${expense.docNo}` : ""}
          </Text>
        </View>

        <View className="shrink items-end gap-1.5">
          {/* Angka sengaja tidak dipotong: "Rp 1.234.567" yang terpangkas jadi "Rp 1.234…"
              adalah angka yang SALAH, bukan angka yang ringkas. Ia dibiarkan membungkus. */}
          <Text size="xl" className="font-bold text-foreground">
            {formatCurrency(expense.amount)}
          </Text>
          {!terkirim ? <Chip label="Menunggu terkirim" tone="info" /> : null}
        </View>
      </View>

      {expense.notes ? (
        <View className="border-border border-t pt-3">
          <Text size="sm" className="text-muted-foreground">
            {expense.notes}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}
