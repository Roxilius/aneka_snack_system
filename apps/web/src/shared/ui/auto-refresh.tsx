"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { AUTO_REFRESH_INTERVAL_MS, formatDataAge } from "@/shared/lib/auto-refresh";

/**
 * Penyegar berkala untuk layar RSC yang datanya bergerak sendiri (pemantauan trip
 * berjalan). Ia tidak mengambil data apa pun — ia hanya memanggil
 * `router.refresh()`, dan seluruh pengambilan tetap di Server Component seperti
 * layar lain. Karena itu ia tipis dan tidak tahu bentuk data mana pun.
 *
 * **Ia pola PERTAMA di repo ini**: sebelum berkas ini tidak ada satu pun
 * `setInterval`, SWR, TanStack Query, maupun EventSource di `apps/web` — seluruh
 * layar memuat sekali lalu diam. Ia sengaja ditulis SEKALI di `shared/ui` supaya
 * layar berikutnya yang butuh data hidup memakainya apa adanya, bukan menyalin
 * `setInterval`-nya. Menyalin polling adalah cara termudah melahirkan versi yang
 * lupa berhenti saat tab tersembunyi, dan yang lupa itu tak terlihat di layar
 * mana pun — ia hanya terlihat sebagai beban di backend.
 *
 * Empat perilaku yang membentuknya, semuanya disengaja:
 *
 * (a) **`enabled` dimiliki PEMANGGIL.** Trip yang sudah selesai tidak berubah
 *     lagi, dan penyegaran yang tetap berjalan di atasnya menjanjikan perubahan
 *     yang mustahil ada — pengamat akan menunggu angka bergerak sampai ia
 *     menyimpulkan layarnya rusak.
 *
 * (b) **Berhenti saat tab tersembunyi.** Menyegarkan tab yang tak dilihat siapa
 *     pun hanya membebani backend. Saat tab kembali terlihat data yang terpajang
 *     sudah pasti basi, jadi ia disegarkan SEKALI lalu intervalnya dimulai ulang
 *     dari titik itu — memulai ulang inilah yang mencegah penyegaran menumpuk,
 *     sebab fase intervalnya ikut disetel ulang, bukan dibiarkan mengejar
 *     ketertinggalan.
 *
 * (c) **Label umur tidak dirender di server.** "Diperbarui 12 detik lalu" adalah
 *     nilai yang berbeda di server dan di klien, dan itu hydration mismatch yang
 *     pasti. Render awalnya karena itu teks netral yang benar di kedua sisi;
 *     hitungannya baru mulai sesudah mount.
 *
 * (d) **Keadaan menyegarkan ditampilkan HALUS.** `isPending` hanya memutar ikon
 *     dan meredupkan teks — ia tidak menyembunyikan atau mengganti isi layar.
 *     Layar yang berkedip tiap 30 detik lebih mengganggu daripada data yang
 *     terlambat 30 detik.
 */
export interface AutoRefreshProps {
  /**
   * `false` mematikan seluruh mekanisme: tak ada interval, tak ada listener, tak
   * ada hitungan. Dipakai untuk objek yang sudah tak berubah lagi.
   */
  enabled: boolean;
  /** Jarak antar penyegaran (ms). Baku `AUTO_REFRESH_INTERVAL_MS`. */
  intervalMs?: number;
  /**
   * Keterangan yang menggantikan hitungan saat `enabled` bernilai `false` — mis.
   * "Trip sudah selesai, data tidak berubah lagi". Dikosongkan berarti komponen
   * tidak merender apa pun saat mati; itu sah, tapi menyebut SEBAB berhentinya
   * lebih baik daripada baris yang hilang tanpa keterangan.
   */
  disabledNote?: string;
  className?: string;
}

export function AutoRefresh({
  enabled,
  intervalMs = AUTO_REFRESH_INTERVAL_MS,
  disabledNote,
  className,
}: AutoRefreshProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // `null` sebelum mount — inilah yang membuat render server dan render klien
  // pertama menghasilkan markup yang sama persis.
  const [lastRefreshAt, setLastRefreshAt] = useState<number | null>(null);
  const [ageSeconds, setAgeSeconds] = useState<number | null>(null);

  // Disimpan di ref agar effect penjadwal tidak ikut dibongkar-pasang tiap render
  // hanya karena identitas fungsinya berubah. Diisi di dalam effect, bukan saat
  // render — menulis ke ref selagi render adalah efek samping yang perilakunya
  // berbeda di Strict Mode.
  const refreshRef = useRef<() => void>(undefined);
  useEffect(() => {
    refreshRef.current = () => {
      setLastRefreshAt(Date.now());
      startTransition(() => router.refresh());
    };
  }, [router, startTransition]);

  // Penjadwal: interval + kepekaan terhadap visibilitas tab.
  useEffect(() => {
    if (!enabled) return;
    // Titik awal hitungan umur: saat layar mulai dipantau, bukan saat modul dimuat.
    setLastRefreshAt(Date.now());

    let timer: ReturnType<typeof setInterval> | undefined;

    const stop = () => {
      if (timer !== undefined) {
        clearInterval(timer);
        timer = undefined;
      }
    };

    const start = () => {
      stop(); // selalu bersihkan dulu — dua interval hidup berarti dua permintaan
      timer = setInterval(() => refreshRef.current?.(), intervalMs);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshRef.current?.(); // yang terpajang sudah pasti basi
        start(); // fase interval disetel ulang dari sini, jadi tidak menumpuk
      } else {
        stop();
      }
    };

    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, intervalMs]);

  // Pencacah label, terpisah dari penjadwal: ia hanya mengubah teks, dan
  // menyatukannya dengan penjadwal berarti seluruh interval penyegar ikut dibongkar
  // setiap detik.
  useEffect(() => {
    if (!enabled || lastRefreshAt === null) return;
    setAgeSeconds(0);
    const tick = setInterval(() => {
      setAgeSeconds(Math.max(0, Math.floor((Date.now() - lastRefreshAt) / 1000)));
    }, 1000);
    return () => clearInterval(tick);
  }, [enabled, lastRefreshAt]);

  if (!enabled) {
    if (!disabledNote) return null;
    return (
      <p className={cn("text-[0.7rem] text-hint", className)}>{disabledNote}</p>
    );
  }

  return (
    <div
      // `aria-live` sengaja dimatikan: hitungan yang berubah tiap detik akan
      // dibacakan tiap detik pula oleh pembaca layar, dan itu kebisingan, bukan
      // informasi.
      aria-live="off"
      className={cn(
        "flex items-center gap-1.5 text-[0.7rem] text-hint transition-opacity",
        isPending && "opacity-60",
        className,
      )}
    >
      <RefreshCw
        aria-hidden
        className={cn("size-3 shrink-0", isPending && "animate-spin")}
      />
      <span className="tabular">
        {ageSeconds === null
          ? // Teks netral: benar di server maupun di klien sebelum hitungan mulai.
            "Diperbarui otomatis"
          : `Diperbarui ${formatDataAge(ageSeconds)}`}
      </span>
    </div>
  );
}
