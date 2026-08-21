import { useCallback, useEffect, useState } from "react";
import {
  mintaIzinLokasi,
  posisiSekarang,
  statusIzinLokasi,
  type Koordinat,
  type StatusIzinLokasi,
} from "@/src/services/location";

/**
 * Posisi perangkat untuk UI — membungkus `services/location` supaya layar tidak pernah
 * menyentuh modul GPS langsung (pola yang sama dengan `use-online.ts` terhadap NetInfo).
 *
 * Tiga aturan yang membentuk hook ini:
 *
 * 1. **Izin TIDAK diminta sendiri saat layar dibuka.** Dialog sistem yang muncul begitu
 *    sebuah daftar terbuka datang tanpa konteks, dan yang ditolak sekali di Android tidak
 *    bisa ditanyakan lagi — satu dialog salah waktu mematikan fitur ini selamanya untuk
 *    perangkat itu. Layar menawarkan tombolnya; penggunanya yang memilih kapan.
 * 2. **Tidak adanya posisi BUKAN galat.** Ia keadaan yang dilaporkan lewat `sebab`, dan
 *    layar tetap bekerja penuh tanpa jarak — jarak adalah keterangan tambahan pada baris,
 *    bukan isinya.
 * 3. **Dibaca SEKALI, tidak diikuti terus-menerus.** `watchPositionAsync` menyalakan GPS
 *    sepanjang layar terbuka; untuk daftar yang jaraknya hanya perlu benar "kira-kira
 *    sekarang", itu menghabiskan baterai yang harus bertahan seharian di jalan. Sales
 *    yang sudah berpindah bisa menyegarkan lewat tombolnya.
 */
export function useCurrentPosition(): {
  koordinat: Koordinat | null;
  izin: StatusIzinLokasi | null;
  memuat: boolean;
  minta: () => Promise<void>;
  segarkan: () => Promise<void>;
} {
  const [koordinat, setKoordinat] = useState<Koordinat | null>(null);
  const [izin, setIzin] = useState<StatusIzinLokasi | null>(null);
  const [memuat, setMemuat] = useState(false);

  const baca = useCallback(async () => {
    setMemuat(true);
    try {
      const hasil = await posisiSekarang();
      if (hasil.ok) {
        setKoordinat(hasil.koordinat);
        setIzin("diizinkan");
      } else {
        setKoordinat(null);
        setIzin(hasil.sebab);
      }
    } finally {
      setMemuat(false);
    }
  }, []);

  // Saat layar dibuka: hanya MEMERIKSA keadaan izin, dan langsung membaca posisi bila
  // izinnya memang sudah diberikan sebelumnya. Tidak ada dialog yang dimunculkan di sini.
  useEffect(() => {
    let hidup = true;
    void statusIzinLokasi().then((status) => {
      if (!hidup) return;
      setIzin(status);
      if (status === "diizinkan") void baca();
    });
    return () => {
      hidup = false;
    };
  }, [baca]);

  const minta = useCallback(async () => {
    const status = await mintaIzinLokasi();
    setIzin(status);
    if (status === "diizinkan") await baca();
  }, [baca]);

  return { koordinat, izin, memuat, minta, segarkan: baca };
}
