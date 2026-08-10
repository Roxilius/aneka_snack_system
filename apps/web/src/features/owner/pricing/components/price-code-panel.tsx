"use client";

import type { PriceCode } from "@anekasnack/types";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { PriceCodeForm } from "./price-code-form";

/**
 * Panel Tambah/Ubah — DI ATAS daftar, bukan halaman tersendiri (pola `OutletPanel`).
 * Daftar tetap di tempatnya; setelah simpan, panel menutup tanpa daftar ter-reload.
 *
 * Arahnya berbeda per lebar layar: menggeser dari kanan di ≥768px, naik dari bawah
 * setinggi layar di bawahnya. Panel samping selebar 440px tidak masuk akal di 390px.
 */
export function PriceCodePanel({
  open,
  priceCode,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** `undefined` = mode tambah. */
  priceCode?: PriceCode;
  onClose: () => void;
  onSaved: (saved?: PriceCode) => void;
}) {
  const editing = Boolean(priceCode);

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className={[
          "inset-y-0 h-full gap-0 border-t p-0",
          // ≥768px: panel kanan. Arah animasinya ditimpa di sini, bukan di `sheet.tsx` —
          // komponen shadcn dibiarkan sedekat mungkin dengan aslinya supaya
          // `shadcn add --overwrite` berikutnya tidak menghapus penyesuaian layar ini.
          "md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-full md:max-w-[27.5rem] md:border-l md:border-t-0",
          "md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right",
        ].join(" ")}
      >
        <SheetHeader className="border-b border-border px-4 py-4 sm:px-5">
          <SheetTitle className="font-display text-lg">
            {editing ? "Ubah Price Code" : "Tambah Price Code"}
          </SheetTitle>
          <SheetDescription>
            Outlet di-assign ke price code dari panel Outlet, bukan dari sini.
          </SheetDescription>
        </SheetHeader>

        {/* `key` memaksa form dibuat ulang saat berpindah baris — tanpa ini, nilai
            price code sebelumnya tertinggal di isian. */}
        <PriceCodeForm
          key={priceCode?.id ?? "new"}
          priceCode={priceCode}
          onSaved={onSaved}
          onCancel={onClose}
        />
      </SheetContent>
    </Sheet>
  );
}
