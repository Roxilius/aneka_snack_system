import type { ReactNode } from "react";
import { View } from "react-native";
import { cn } from "@/src/shared/lib/cn";
import { Text } from "./Text";

/**
 * Kartu + judul bagian — pembentuk hirarki layar lapangan.
 *
 * Sebelumnya tiap layar merakit `rounded-lg border border-border bg-card p-4` sendiri,
 * dan nilainya sudah mulai berselisih antar berkas (p-4 vs p-3.5, ada/tidaknya gap).
 * Bedanya kecil per layar tapi terlihat jelas saat dua layar dibuka berurutan.
 *
 * Sudut `rounded-2xl` (14px) dan padding `p-5` adalah nilai BAKU seluruh permukaan aplikasi
 * ini — `EmptyState` dan `ListRow` memakai radius yang sama. Kartu yang lebih tajam
 * sudutnya di satu layar terbaca sebagai layar dari aplikasi lain.
 */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <View className={cn("gap-3.5 rounded-2xl border border-border bg-card p-5", className)}>
      {children}
    </View>
  );
}

/**
 * Judul di ATAS kartu (bukan di dalamnya) — penanda bahwa yang menyusul adalah kelompok
 * baru. `keterangan` untuk kalimat yang menjelaskan sebab isinya bisa membingungkan;
 * ia bagian dari judul, bukan catatan kaki yang terlewat dibaca.
 *
 * Bentuknya sengaja KECIL, tebal, berhuruf renggang, dan redup — kebalikan dari judul di
 * dalam kartu. Kepala bagian bertugas MEMISAHKAN, bukan menarik perhatian: yang harus
 * paling menonjol di layar adalah angka dan nama di dalam kartunya, bukan kata "Riwayat".
 *
 * `letterSpacing` ditulis sebagai gaya, bukan kelas `tracking-*`: nilai Tailwind untuk
 * letter-spacing berbasis `em`, sedangkan React Native hanya menerima piksel absolut.
 */
export function SectionTitle({
  judul,
  keterangan,
  aksi,
}: {
  judul: string;
  keterangan?: string;
  aksi?: ReactNode;
}) {
  return (
    <View className="flex-row items-start justify-between gap-3 px-1">
      <View className="flex-1 gap-1">
        <Text
          size="xs"
          style={{ letterSpacing: 0.9 }}
          className="font-bold uppercase text-muted-foreground"
        >
          {judul}
        </Text>
        {keterangan ? (
          <Text size="xs" className="text-hint">
            {keterangan}
          </Text>
        ) : null}
      </View>
      {aksi}
    </View>
  );
}

/**
 * Baris berlabel di dalam kartu. `nilai` boleh membungkus — angka rupiah panjang yang
 * dipotong menjadi "Rp 12.345…" adalah angka yang SALAH, bukan angka yang ringkas.
 */
export function DataRow({
  label,
  nilai,
  catatan,
  pemisah = true,
}: {
  label: string;
  nilai: string;
  catatan?: string;
  /** Baris pertama dalam satu kelompok tidak butuh garis di atasnya. */
  pemisah?: boolean;
}) {
  return (
    <View
      className={cn(
        "flex-row items-start justify-between gap-4 py-3",
        pemisah && "border-border border-t",
      )}
    >
      <View className="flex-1 gap-0.5">
        <Text size="sm" className="text-muted-foreground">
          {label}
        </Text>
        {catatan ? (
          <Text size="xs" className="text-hint">
            {catatan}
          </Text>
        ) : null}
      </View>
      <Text size="base" className="shrink font-semibold text-foreground">
        {nilai}
      </Text>
    </View>
  );
}
