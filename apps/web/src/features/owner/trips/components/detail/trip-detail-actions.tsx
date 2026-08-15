"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, PackageCheck } from "lucide-react";
import type { TripDetail } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { canCloseTrip, canLoadVan, loadVanLabel, vanLoadingHref } from "../../params";
import { CloseTripDialog } from "../close-trip-dialog";

export interface TripDetailPermissions {
  canClose: boolean;
  /** `van_loading:create` — milik GUDANG. Owner biasanya tak memilikinya. */
  canLoadVan: boolean;
}

/**
 * Bar aksi halaman detail trip.
 *
 * **Aksi yang pasti ditolak server tidak ditawarkan** (pola `owner/outlets`): "Tutup
 * trip" hanya muncul pada trip Berjalan, dan "Muat van" menghilang setelah trip Selesai.
 * Bila keduanya tak tersedia, bar ini tidak dirender sama sekali — deretan tombol mati
 * hanya memberi tahu apa yang TIDAK bisa dilakukan.
 *
 * Dialog Tutup menerima `summary` yang SUDAH dimuat halaman ini, jadi setoran seharusnya
 * langsung tampil tanpa permintaan tambahan.
 */
export function TripDetailActions({
  trip,
  permissions,
}: {
  trip: TripDetail;
  permissions: TripDetailPermissions;
}) {
  const router = useRouter();
  const [closing, setClosing] = useState(false);

  const bolehTutup = permissions.canClose && canCloseTrip(trip.status);
  const bolehMuat = permissions.canLoadVan && canLoadVan(trip.status);

  if (!bolehTutup && !bolehMuat) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {bolehMuat ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={vanLoadingHref(trip.id)}>
              <PackageCheck className="size-4" />
              {/* "Muat susulan" pada trip berjalan: ia MENAMBAH di atas muatan yang ada,
                  bukan mengisi van dari nol. */}
              {loadVanLabel(trip.status)}
            </Link>
          </Button>
        ) : null}

        {bolehTutup ? (
          <Button size="sm" onClick={() => setClosing(true)}>
            <Lock className="size-4" />
            Tutup trip
          </Button>
        ) : null}
      </div>

      <CloseTripDialog
        trip={closing ? trip : null}
        summary={trip.summary}
        onClose={() => setClosing(false)}
        onDone={() => {
          setClosing(false);
          // Status, KPI, dan bar aksi semuanya berubah setelah penutupan — muat ulang
          // data server alih-alih menambal keadaan di klien.
          router.refresh();
        }}
      />
    </>
  );
}
