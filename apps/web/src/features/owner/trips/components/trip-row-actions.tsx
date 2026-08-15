"use client";

import Link from "next/link";
import { Eye, MoreVertical, PackageCheck, Lock } from "lucide-react";
import type { Trip } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  canCloseTrip,
  canLoadVan,
  loadVanLabel,
  tripDetailHref,
  vanLoadingHref,
} from "../params";

export interface TripRowPermissions {
  canCreate: boolean;
  canClose: boolean;
  /** `van_loading:create` — milik GUDANG. Owner biasanya tak memilikinya. */
  canLoadVan: boolean;
}

/**
 * Aksi baris trip.
 *
 * **Tidak ada "Ubah"**: `PUT /trips/{id}` tidak ada di §6.1, dan menu yang menawarkannya
 * hanya menjanjikan kendali yang tak ada. **Tidak ada "Mulai trip"** juga — status naik
 * ke `IN_PROGRESS` sebagai AKIBAT muat van (UC-O-16 Alt-A), bukan lewat aksi terpisah.
 *
 * "Tutup trip" hanya muncul pada baris `IN_PROGRESS`: server menolak sisanya dengan 422
 * `TRIP_NOT_ACTIVE`, dan menawarkan aksi yang pasti gagal memaksa pengguna menemukan
 * aturannya lewat pesan error (pola `owner/outlets`).
 */
export function TripRowActions({
  trip,
  permissions,
  onClose,
}: {
  trip: Trip;
  permissions: TripRowPermissions;
  onClose: (trip: Trip) => void;
}) {
  const bolehTutup = permissions.canClose && canCloseTrip(trip.status);
  const bolehMuat = permissions.canLoadVan && canLoadVan(trip.status);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Aksi untuk trip ${trip.routeName ?? trip.id}`}
        >
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem asChild>
          <Link href={tripDetailHref(trip.id)}>
            <Eye className="size-4" />
            Lihat detail
          </Link>
        </DropdownMenuItem>

        {bolehMuat ? (
          <DropdownMenuItem asChild>
            <Link href={vanLoadingHref(trip.id)}>
              <PackageCheck className="size-4" />
              {loadVanLabel(trip.status)}
            </Link>
          </DropdownMenuItem>
        ) : null}

        {bolehTutup ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onClose(trip)}>
              <Lock className="size-4" />
              Tutup trip
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
