"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/shared/lib/cn";
import type { MonitorMapProps } from "./monitor-map";

export type { MapPoint, MapMarkerKind, MonitorMapProps } from "./monitor-map";

/**
 * Pembungkus pemuatan peta. Inilah yang diimpor layar — BUKAN `monitor-map.tsx`
 * langsung.
 *
 * Leaflet menyentuh `window` dan `document` saat modulnya dievaluasi, jadi
 * merendernya di server melempar `window is not defined` dan menjatuhkan seluruh
 * halaman, bukan hanya petanya. `ssr: false` mematikan render server untuk
 * cabang ini; karena opsi itu hanya sah di komponen klien, berkas ini
 * `"use client"` sementara isinya tetap tipis.
 *
 * Manfaat sampingannya nyata: leaflet + CSS-nya tidak ikut membebani bundel awal
 * layar lain yang tak berpeta.
 */
const LazyMonitorMap = dynamic(() => import("./monitor-map").then((m) => m.MonitorMap), {
  ssr: false,
  // `loading` tidak menerima props, jadi ia tak bisa mewarisi `className` tinggi
  // dari pemanggil. `h-full` dipakai bila wadahnya sudah bertinggi, dan
  // `min-h-64` menjaga agar kerangkanya tetap terlihat bila belum — kerangka
  // setinggi nol tidak bisa dibedakan dari layar yang tidak memuat apa pun.
  loading: () => <MonitorMapSkeleton className="h-full min-h-64 w-full" />,
});

/**
 * Kerangka peta. Ukurannya mengikuti `className` pemanggil supaya tinggi layar
 * tidak melompat saat peta selesai dimuat — pergeseran tata letak pada layar yang
 * menyegar sendiri terbaca seperti layar yang berkedip rusak.
 */
export function MonitorMapSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-busy
      aria-label="Memuat peta"
      className={cn("overflow-hidden rounded-lg border border-border", className)}
    >
      <Skeleton className="h-full w-full rounded-none" />
    </div>
  );
}

export function MonitorMapLoader({ outlets, salesPosition, className }: MonitorMapProps) {
  return <LazyMonitorMap outlets={outlets} salesPosition={salesPosition} className={className} />;
}
