import { Children, type ReactNode } from "react";
import { View } from "react-native";
import { cn } from "@/src/shared/lib/cn";

/**
 * Kisi berkolom — pembungkus baku untuk kartu KPI dan daftar yang dipindai.
 *
 * Kelas basisnya datang dari `useResponsive()` sebagai STRING STATIS; komponen ini tidak
 * pernah menghitung sendiri berapa kolom yang muat. Pemisahan itu disengaja: aturan lebar
 * hidup di satu berkas (`shared/lib/responsive.ts`), dan yang di sini hanya jarak antar-sel.
 *
 * Jaraknya dibuat dengan padding di tiap sel plus margin negatif di wadahnya, bukan dengan
 * `gap`. Sebabnya: `gap` pada `flex-wrap` memotong lebar sel di luar hitungan `basis-1/n`,
 * sehingga tiga kolom pada kisi tiga kolom akan melimpah ke baris berikutnya satu per satu
 * — kerusakan yang hanya muncul pada lebar tertentu dan mudah lolos.
 *
 * Anak yang bernilai `null`/`false` TIDAK menghasilkan sel kosong. Baris yang disaring
 * secara kondisional (`{boleh ? <Kartu/> : null}`) sangat lazim di layar-layar ini, dan sel
 * kosong berlebar `basis-1/2` menyisakan lubang di tengah kisi yang terbaca sebagai kartu
 * yang gagal dimuat.
 */
export function Kisi({
  basis,
  children,
  className,
}: {
  /** `basisKpi` atau `basisDaftar` dari `useResponsive()`. */
  basis: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={cn("-mx-1.5 flex-row flex-wrap", className)}>
      {Children.map(children, (anak) =>
        anak === null || anak === undefined || typeof anak === "boolean" ? null : (
          <View className={cn(basis, "p-1.5")}>{anak}</View>
        ),
      )}
    </View>
  );
}
