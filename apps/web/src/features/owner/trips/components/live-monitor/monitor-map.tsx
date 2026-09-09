"use client";

// CSS leaflet diimpor HANYA di berkas ini — komponen yang sudah client-only dan
// dimuat lewat `next/dynamic({ ssr: false })`. Berkas itu memuat warna hardcode,
// sementara repo ini melarang hex di mana pun (token tema satu sumber:
// `packages/theme` → `globals.css`). Yang dipakai darinya adalah LAYOUT dan
// posisi kontrol — bagian yang memang bukan identitas visual dan tidak punya
// padanan token. Warnanya ditimpa di wrapper `.asnack-map` di bawah lewat
// varian arbitrer Tailwind, jadi tak ada satu pun hex yang ditulis tangan di sini.
import "leaflet/dist/leaflet.css";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { cn } from "@/shared/lib/cn";

/**
 * Peta pemantauan — PRESENTATIONAL MURNI.
 *
 * Ia tidak mengambil data, tidak tahu bentuk DTO mana pun, dan tipe props-nya
 * didefinisikan LOKAL alih-alih diimpor dari `@anekasnack/types`/`contracts`.
 * Sebabnya bukan kemalasan: peta hanya butuh titik berkoordinat dan sebuah label,
 * dan mengikatnya ke DTO berarti setiap perubahan kontrak backend menyentuh
 * komponen yang sebenarnya tidak berkepentingan. Penyambungan ke DTO nyata
 * dilakukan pemanggil, di lapisan fitur.
 */

/** Jenis penanda. Menentukan BENTUK marker, bukan sekadar warnanya. */
export type MapMarkerKind = "outlet" | "sales";

/** Satu titik di peta. `visited` hanya bermakna untuk titik outlet. */
export interface MapPoint {
  id: string;
  label: string;
  lat: number;
  lng: number;
  /** Sudah dikunjungi pada trip berjalan. `undefined` diperlakukan belum. */
  visited?: boolean;
}

export interface MonitorMapProps {
  /** Titik outlet pada rute trip. Boleh kosong. */
  outlets: MapPoint[];
  /** Posisi sales terakhir yang diketahui. `null` bila belum ada. */
  salesPosition?: MapPoint | null;
  /**
   * Tinggi peta ditentukan PEMANGGIL lewat class (mis. `h-[28rem]`). Peta tanpa
   * tinggi eksplisit akan runtuh jadi 0px — leaflet mengukur wadahnya, bukan
   * sebaliknya — dan yang terlihat adalah layar kosong tanpa pesan galat.
   */
  className?: string;
}

/**
 * Ikon marker dibuat dengan `L.divIcon`, BUKAN ikon bawaan leaflet.
 *
 * Ikon bawaan menunjuk `marker-icon.png` lewat URL RELATIF terhadap berkas CSS.
 * Di bundler Next URL itu tidak selamat melewati proses build, jadi markernya
 * hilang sama sekali (atau muncul sebagai gambar rusak) — jebakan yang selalu
 * "diperbaiki" orang dengan menambal `L.Icon.Default.prototype._getIconUrl`.
 * Tambalan itu tidak dipakai di sini: `divIcon` bermarkup sendiri menghapus
 * kebutuhan berkas gambar SEKALIGUS menyelesaikan jebakan kedua — warnanya jadi
 * class token Tailwind, bukan piksel hex yang dipanggang ke dalam PNG dan
 * mustahil mengikuti tema gelap.
 */
function markerIcon(kind: MapMarkerKind, visited: boolean): L.DivIcon {
  if (kind === "sales") {
    // Bentuknya sengaja BERBEDA dari outlet (kotak berputar 45°, bukan lingkaran):
    // pembedaan yang hanya lewat warna hilang bagi pembaca buta warna, dan titik
    // "di mana sales sekarang" adalah satu-satunya titik yang tidak boleh keliru
    // dibaca sebagai outlet.
    return L.divIcon({
      className: "",
      html: `<span class="block size-4 rotate-45 rounded-[3px] border-2 border-card bg-primary shadow-md ring-2 ring-primary/35"></span>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
      popupAnchor: [0, -10],
    });
  }
  // Outlet: sudah dikunjungi = lingkaran PADAT; belum = lingkaran BERONGGA.
  // Padat vs berongga tetap terbaca saat dicetak hitam-putih.
  const fill = visited ? "bg-success border-card" : "bg-card border-muted-foreground";
  return L.divIcon({
    className: "",
    html: `<span class="block size-3 rounded-full border-2 ${fill} shadow-sm"></span>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
    popupAnchor: [0, -8],
  });
}

/**
 * Menyetel bingkai peta. Aturannya: bila posisi sales diketahui, DIA yang jadi
 * pusat — itulah yang dicari pengamat saat membuka layar; bila tidak, peta
 * dibingkai ke sebaran seluruh outlet agar rutenya terlihat utuh.
 *
 * Terpisah sebagai komponen anak karena `useMap()` hanya hidup di dalam
 * `MapContainer`; prop `center`/`bounds` milik MapContainer sendiri hanya dibaca
 * sekali saat dipasang dan tidak ikut berubah saat titiknya diperbarui —
 * padahal layar ini menyegar sendiri tiap 30 detik.
 */
function FitView({ outlets, salesPosition }: { outlets: MapPoint[]; salesPosition?: MapPoint | null }) {
  const map = useMap();

  useEffect(() => {
    if (salesPosition) {
      map.setView([salesPosition.lat, salesPosition.lng], Math.max(map.getZoom(), 13), {
        animate: false,
      });
      return;
    }
    if (outlets.length === 1) {
      const only = outlets[0]!;
      map.setView([only.lat, only.lng], 14, { animate: false });
      return;
    }
    if (outlets.length > 1) {
      map.fitBounds(
        L.latLngBounds(outlets.map((p) => [p.lat, p.lng] as [number, number])),
        { padding: [32, 32], animate: false },
      );
    }
  }, [map, outlets, salesPosition]);

  return null;
}

export function MonitorMap({ outlets, salesPosition, className }: MonitorMapProps) {
  const points = useMemo(
    () => outlets.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)),
    [outlets],
  );
  const hasAnything = points.length > 0 || Boolean(salesPosition);

  // Larik kosong TIDAK dirender sebagai peta: peta abu-abu yang diam terbaca
  // persis seperti peta yang gagal memuat tile, dan pengamat akan menyalahkan
  // jaringan atas keadaan yang sebenarnya normal (rute belum punya koordinat).
  if (!hasAnything) {
    return (
      <div
        role="status"
        className={cn(
          "grid place-items-center rounded-lg border border-dashed border-border bg-muted/40 px-6 text-center",
          className,
        )}
      >
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-muted-foreground">Belum ada titik untuk dipetakan</p>
          <p className="text-xs text-hint">
            Peta muncul setelah outlet rute punya koordinat atau posisi sales terkirim.
          </p>
        </div>
      </div>
    );
  }

  const center: [number, number] = salesPosition
    ? [salesPosition.lat, salesPosition.lng]
    : [points[0]!.lat, points[0]!.lng];

  return (
    <div
      className={cn(
        "asnack-map overflow-hidden rounded-lg border border-border",
        // Penimpaan warna leaflet lewat TOKEN, bukan hex. Varian arbitrer dipakai
        // agar aturannya tinggal bersama komponennya dan tidak mengotori
        // `globals.css` yang merupakan salinan `packages/theme`.
        "[&_.leaflet-container]:bg-muted [&_.leaflet-container]:font-sans",
        "[&_.leaflet-control-attribution]:bg-card/85 [&_.leaflet-control-attribution]:text-hint",
        "[&_.leaflet-control-attribution_a]:text-foreground",
        "[&_.leaflet-bar]:border-border [&_.leaflet-bar]:shadow-sm",
        "[&_.leaflet-bar_a]:border-border [&_.leaflet-bar_a]:bg-card [&_.leaflet-bar_a]:text-foreground",
        "[&_.leaflet-bar_a:hover]:bg-muted",
        "[&_.leaflet-popup-content-wrapper]:bg-popover [&_.leaflet-popup-content-wrapper]:text-popover-foreground [&_.leaflet-popup-content-wrapper]:rounded-md",
        "[&_.leaflet-popup-tip]:bg-popover",
        className,
      )}
    >
      <MapContainer
        center={center}
        zoom={13}
        // Zoom gulir HIDUP — keputusan owner proyek. Konsekuensinya diketahui dan
        // diterima: kursor yang melewati peta saat menggulir halaman akan men-zoom
        // alih-alih meneruskan gulirannya. Ditukar dengan zoom yang tak menuntut
        // membidik tombol +/- pada layar yang memang dipakai sambil mengamati.
        scrollWheelZoom={true}
        // Responsif: leaflet mengukur wadahnya, jadi tinggi/lebar penuh di sini
        // dan ukuran sebenarnya datang dari `className` milik pemanggil.
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          // Atribusi WAJIB dirender — ia syarat lisensi tile OpenStreetMap, bukan
          // hiasan. Menghapusnya membuat pemakaian tile-nya melanggar lisensi.
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">Kontributor OpenStreetMap</a>'
          maxZoom={19}
        />

        {points.map((point) => (
          <Marker
            key={point.id}
            position={[point.lat, point.lng]}
            icon={markerIcon("outlet", Boolean(point.visited))}
          >
            <Popup>
              <span className="text-xs font-medium">{point.label}</span>
              <span className="block text-[0.7rem] text-muted-foreground">
                {point.visited ? "Sudah dikunjungi" : "Belum dikunjungi"}
              </span>
            </Popup>
          </Marker>
        ))}

        {salesPosition ? (
          <Marker
            position={[salesPosition.lat, salesPosition.lng]}
            icon={markerIcon("sales", false)}
            zIndexOffset={1000}
          >
            <Popup>
              <span className="text-xs font-medium">{salesPosition.label}</span>
              <span className="block text-[0.7rem] text-muted-foreground">Posisi sales terakhir</span>
            </Popup>
          </Marker>
        ) : null}

        <FitView outlets={points} salesPosition={salesPosition} />
      </MapContainer>
    </div>
  );
}
