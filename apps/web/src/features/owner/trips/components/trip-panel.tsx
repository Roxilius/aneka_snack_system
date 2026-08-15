"use client";

import type { StockLocation } from "@anekasnack/types";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TripForm } from "./trip-form";

/**
 * Panel "Buat trip" — DI ATAS daftar, bukan halaman tersendiri.
 *
 * Hanya mode TAMBAH: `PUT /trips/{id}` tidak ada di §6.1. Trip yang salah tidak diubah
 * melainkan dibiarkan (`PLANNED` tanpa muat van tak berpengaruh apa pun), sehingga panel
 * Ubah hanya akan menjanjikan kendali yang tak ada.
 *
 * Arahnya berbeda per lebar layar: menggeser dari kanan di ≥768px, naik dari bawah
 * setinggi layar di bawahnya. Panel samping selebar 440px tidak masuk akal di 390px.
 */
export function TripPanel({
  open,
  vanLocations,
  onClose,
  onSaved,
}: {
  open: boolean;
  /**
   * Lokasi bertipe `VAN` yang AKTIF. Daftar sengaja dimuat di server dan diturunkan ke
   * sini sebagai prop: isinya segelintir baris, jadi combobox cari-di-server justru
   * menambah satu permintaan untuk sesuatu yang muat seluruhnya dalam satu dropdown.
   */
  vanLocations: StockLocation[];
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className={[
          "inset-y-0 h-full gap-0 border-t p-0",
          "md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-full md:max-w-[27.5rem] md:border-l md:border-t-0",
          "md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right",
        ].join(" ")}
      >
        <SheetHeader className="border-b border-border px-4 py-4 sm:px-5">
          <SheetTitle className="font-display text-lg">Buat Trip</SheetTitle>
          <SheetDescription>
            Trip lahir berstatus Direncanakan. Ia berubah menjadi Berjalan sendiri
            setelah gudang memuat vannya — tidak ada tombol &ldquo;mulai trip&rdquo;.
          </SheetDescription>
        </SheetHeader>

        {/* `key` memaksa form dibuat ulang tiap kali panel dibuka — tanpa ini isian
            percobaan sebelumnya tertinggal setelah panel ditutup lalu dibuka lagi. */}
        <TripForm
          key={open ? "open" : "closed"}
          vanLocations={vanLocations}
          onSaved={onSaved}
          onCancel={onClose}
        />
      </SheetContent>
    </Sheet>
  );
}
