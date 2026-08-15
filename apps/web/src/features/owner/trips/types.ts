/**
 * HANYA view/form types — entity `Trip` dkk tetap di `@anekasnack/types`
 * (conventions.md §4.3).
 */

/**
 * Nilai form panel "Buat trip". Semua string: itulah yang dikembalikan DOM, termasuk
 * tanggal — `<input type="date">` pun memberi `""` saat dikosongkan.
 *
 * `status` sengaja TIDAK ada. Backend selalu melahirkan trip sebagai `PLANNED`, dan ia
 * hanya berpindah sebagai AKIBAT muat van lalu penutupan; menampilkannya sebagai isian
 * akan menjanjikan kendali yang tidak ada (jebakan #8 brief trip).
 *
 * `createdTz` juga tidak ada di sini: nilainya dibaca dari perangkat saat kirim
 * (`Intl.DateTimeFormat().resolvedOptions().timeZone`), bukan diketik pengguna.
 */
export interface TripFormValues {
  routeId: string;
  salesUserId: string;
  /** Lokasi stok bertipe `VAN`; dari `GET /stock/locations?type=VAN`. */
  vanLocationId: string;
  plannedStartDate: string;
  /** Kosong = trip tanpa rencana tanggal selesai. */
  plannedEndDate: string;
  notes: string;
}

/** Payload yang benar-benar dikirim ke `POST /trips` (`CreateTripRequest` backend). */
export interface TripSubmitValues {
  routeId: string;
  salesUserId: string;
  /** Absen = pakai van milik sales itu (dibuatkan backend bila belum ada). */
  vanLocationId?: string;
  plannedStartDate: string;
  plannedEndDate?: string;
  notes?: string;
  createdTz: string;
}

/**
 * Nilai dialog "Tutup trip". `cashDeposited` string karena `<input type="number">`
 * mengembalikan `""` saat dikosongkan — memaksanya jadi `number` di sini mengubah
 * "belum diisi" menjadi setoran Rp 0, yang justru angka yang sah dan berbahaya.
 */
export interface CloseTripFormValues {
  cashDeposited: string;
  notes: string;
}
