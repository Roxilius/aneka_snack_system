"use client";

import type { User } from "@anekasnack/types";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { UserForm } from "./user-form";

/**
 * Panel Tambah/Ubah — DI ATAS daftar, bukan halaman tersendiri (pola `outlet-panel.tsx`).
 *
 * Daftar tetap di tempatnya dan tetap terbaca di balik lapisan redup; setelah simpan,
 * panel menutup tanpa daftar ter-reload sehingga posisi gulir, pencarian, dan filter
 * bertahan.
 *
 * Arahnya berbeda per lebar layar: menggeser dari kanan di ≥768px, naik dari bawah
 * setinggi layar di bawahnya. Panel samping selebar 440px tidak masuk akal di 390px.
 */
export function UserPanel({
  open,
  user,
  currentUserId,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** `undefined` = mode tambah. */
  user?: User;
  currentUserId: string;
  onClose: () => void;
  onSaved: (saved?: User) => void;
}) {
  const editing = Boolean(user);

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className={[
          // Ponsel: sheet penuh dari bawah.
          "inset-y-0 h-full gap-0 border-t p-0",
          // ≥768px: panel kanan. Arah animasinya ikut ditimpa di sini, bukan di
          // `sheet.tsx` — komponen shadcn sengaja dibiarkan sedekat mungkin dengan
          // aslinya supaya `shadcn add --overwrite` berikutnya tidak menghapusnya.
          "md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-full md:max-w-[27.5rem] md:border-l md:border-t-0",
          "md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right",
        ].join(" ")}
      >
        <SheetHeader className="border-b border-border px-4 py-4 sm:px-5">
          <SheetTitle className="font-display text-lg">
            {editing ? "Ubah Pengguna" : "Tambah Pengguna"}
          </SheetTitle>
          <SheetDescription>
            {editing
              ? "Password tidak diubah dari sini — pakai menu ⋮ pada barisnya, karena mengganti password memutus sesi yang sedang berjalan."
              : "Akun baru langsung aktif. Peran menentukan menu yang ia lihat setelah login."}
          </SheetDescription>
        </SheetHeader>

        {/* `key` memaksa form dibuat ulang saat berpindah pengguna — tanpa ini, nilai
            pengguna sebelumnya tertinggal di isian saat owner membuka baris berikutnya. */}
        <UserForm
          key={user?.id ?? "new"}
          user={user}
          currentUserId={currentUserId}
          onSaved={onSaved}
          onCancel={onClose}
        />
      </SheetContent>
    </Sheet>
  );
}
