"use client";

import type { Outlet } from "@anekasnack/types";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { OutletForm } from "./outlet-form";

/**
 * Panel Tambah/Ubah — DI ATAS daftar, bukan halaman tersendiri.
 *
 * Daftar tetap di tempatnya dan tetap terbaca di balik lapisan redup; setelah simpan,
 * panel menutup tanpa daftar ter-reload sehingga posisi gulir, pencarian, dan filter
 * bertahan — penting karena owner biasanya memproses beberapa outlet berturut-turut
 * saat membersihkan antrean.
 *
 * Arahnya berbeda per lebar layar: menggeser dari kanan di ≥768px, naik dari bawah
 * setinggi layar di bawahnya. Panel samping selebar 440px tidak masuk akal di 390px.
 */
export function OutletPanel({
  open,
  outlet,
  canReadPriceCodes,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** `undefined` = mode tambah. */
  outlet?: Outlet;
  /** `price_code:read` — tanpa itu isian price code jadi keterangan baca-saja. */
  canReadPriceCodes: boolean;
  onClose: () => void;
  onSaved: (saved?: Outlet) => void;
}) {
  const editing = Boolean(outlet);

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className={[
          // Ponsel: sheet penuh dari bawah.
          "inset-y-0 h-full gap-0 border-t p-0",
          // ≥768px: panel kanan. Arah animasinya ikut ditimpa di sini, bukan di
          // `sheet.tsx` — komponen shadcn sengaja dibiarkan sedekat mungkin dengan
          // aslinya supaya `shadcn add --overwrite` berikutnya tidak menghapus
          // penyesuaian milik layar ini.
          "md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-full md:max-w-[27.5rem] md:border-l md:border-t-0",
          "md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right",
        ].join(" ")}
      >
        <SheetHeader className="border-b border-border px-4 py-4 sm:px-5">
          <SheetTitle className="font-display text-lg">
            {editing ? "Ubah Outlet" : "Tambah Outlet"}
          </SheetTitle>
          <SheetDescription>
            Harga mengikuti price code yang dipilih; daftar harganya sendiri diatur di
            menu Harga Outlet.
          </SheetDescription>
        </SheetHeader>

        {/* `key` memaksa form dibuat ulang saat berpindah outlet — tanpa ini, nilai
            outlet sebelumnya tertinggal di isian saat owner membuka baris berikutnya. */}
        <OutletForm
          key={outlet?.id ?? "new"}
          outlet={outlet}
          canReadPriceCodes={canReadPriceCodes}
          onSaved={onSaved}
          onCancel={onClose}
        />
      </SheetContent>
    </Sheet>
  );
}
