"use client";

import type { Route } from "@anekasnack/types";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { RouteForm } from "./route-form";

/**
 * Panel Tambah/Ubah — DI ATAS daftar, bukan halaman tersendiri (pola `PriceCodePanel`).
 * Daftar tetap di tempatnya; setelah simpan, panel menutup tanpa daftar ter-reload.
 *
 * Arahnya berbeda per lebar layar: menggeser dari kanan di ≥768px, naik dari bawah
 * setinggi layar di bawahnya. Panel samping selebar 440px tidak masuk akal di 390px.
 */
export function RoutePanel({
  open,
  route,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** `undefined` = mode tambah. */
  route?: Route;
  onClose: () => void;
  onSaved: (saved?: Route) => void;
}) {
  const editing = Boolean(route);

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
            {editing ? "Ubah Rute" : "Tambah Rute"}
          </SheetTitle>
          <SheetDescription>
            Urutan kunjungan outlet disusun di halaman rute, bukan dari sini.
          </SheetDescription>
        </SheetHeader>

        {/* `key` memaksa form dibuat ulang saat berpindah baris — tanpa ini, nilai
            rute sebelumnya tertinggal di isian. */}
        <RouteForm
          key={route?.id ?? "new"}
          route={route}
          onSaved={onSaved}
          onCancel={onClose}
        />
      </SheetContent>
    </Sheet>
  );
}
