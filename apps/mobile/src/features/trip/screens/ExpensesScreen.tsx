import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, Text, View } from "react-native";
import { EXPENSE_CATEGORIES } from "@anekasnack/constants";
import { formatCurrency, formatDateTime, groupDigits, parseCurrency } from "@anekasnack/format";
import type { Expense, ExpenseCategory } from "@anekasnack/types";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Input } from "@/src/shared/ui/Input";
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
 */

const LABEL_KATEGORI: Record<ExpenseCategory, string> = {
  FUEL: "Bensin",
  FOOD: "Makan",
  TOLL: "Tol",
  PARKING: "Parkir",
  LODGING: "Penginapan",
  CIGARETTE: "Rokok",
  OTHER: "Lainnya",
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
    <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-4 p-4">
      <View className="gap-3 rounded-lg border border-border bg-card p-4">
        <Text className="font-semibold text-base text-foreground">Catat biaya</Text>

        <View className="flex-row flex-wrap gap-2">
          {EXPENSE_CATEGORIES.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityState={{ selected: kategori === c }}
              onPress={() => setKategori(c)}
              className={`rounded-full border px-3.5 py-2 ${
                kategori === c ? "border-primary bg-primary" : "border-border bg-background"
              }`}
            >
              <Text
                className={`font-semibold text-sm ${
                  kategori === c ? "text-primary-foreground" : "text-foreground"
                }`}
              >
                {LABEL_KATEGORI[c]}
              </Text>
            </Pressable>
          ))}
        </View>

        <Input
          label="Nominal"
          icon="dollar-sign"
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
      </View>

      <View className="flex-row items-baseline justify-between px-1">
        <Text className="font-semibold text-base text-foreground">Riwayat</Text>
        <Text className="font-semibold text-foreground text-sm">{formatCurrency(total)}</Text>
      </View>

      {belumTerkirim > 0 ? (
        <Banner
          tone="info"
          icon="upload-cloud"
          message={`${belumTerkirim} biaya menunggu terkirim. Semuanya sudah tersimpan di perangkat.`}
        />
      ) : null}

      <FlatList
        scrollEnabled={false}
        data={expenses}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={() => <View className="h-2" />}
        ListEmptyComponent={
          <Text className="p-4 text-center text-muted-foreground text-sm">
            Belum ada biaya tercatat pada trip ini.
          </Text>
        }
        renderItem={({ item }) => <BarisBiaya expense={item} />}
      />
    </ScrollView>
  );
}

function BarisBiaya({ expense }: { expense: Expense }) {
  const terkirim = Boolean(expense.docNo);
  return (
    <View className="flex-row items-center gap-3 rounded-lg border border-border bg-card p-3.5">
      <View className="flex-1">
        <Text className="font-semibold text-base text-foreground">
          {LABEL_KATEGORI[expense.category]}
        </Text>
        <Text className="mt-0.5 text-muted-foreground text-xs">
          {/* Dokumen → ditampilkan memakai ZONA DOKUMEN, berlabel WIB/WITA/WIT. Sales lintas
              provinsi benar-benar berpindah zona, dan bon harus terbaca pada jam kejadiannya. */}
          {formatDateTime(expense.spentAt, expense.createdTz)}
          {terkirim ? ` · ${expense.docNo}` : ""}
        </Text>
        {expense.notes ? (
          <Text className="mt-1 text-muted-foreground text-sm">{expense.notes}</Text>
        ) : null}
      </View>
      <View className="items-end gap-1">
        <Text className="font-semibold text-base text-foreground">
          {formatCurrency(expense.amount)}
        </Text>
        {!terkirim ? (
          <Text className="rounded-sm bg-info-soft px-2 py-0.5 text-info-strong text-xs">
            Menunggu terkirim
          </Text>
        ) : null}
      </View>
    </View>
  );
}
