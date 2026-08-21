import { useMemo } from "react";
import type { Trip } from "@anekasnack/types";
import { tripsDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";

/**
 * Screen → hook → DAO. Bacaan REAKTIF terhadap SQLite, jadi baris yang baru ditulis
 * usecase langsung muncul tanpa layar perlu tahu apa pun tentang outbox.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan
 * menangkapnya karena memang tak ada impor yang salah.
 */

/**
 * Trip yang sedang berjalan; `null` saat sales antar-trip.
 *
 * **Hook ini SENGAJA berdiri sendiri di empat fitur** (`trip`, `titip`, `van-stock`,
 * `visits`) alih-alih diimpor dari sini. `features/*` dilarang saling impor dan itu
 * ditegakkan lint, sedangkan `shared/` tidak boleh mengimpor `db/` — jadi tak ada satu pun
 * tempat yang boleh dipakai bersama untuk menampungnya. Yang benar-benar dipakai bersama
 * adalah `tripsDao`, dan DAO memang lapisan yang boleh dibaca keempatnya (`features → db`).
 *
 * Menyalin empat baris ini lebih sedikit mengulang daripada dua alternatifnya: membaca DAO
 * langsung di tiap layar melanggar urutan screen → hook → dao (dan membocorkan bentuk row
 * bila anotasinya lupa ditulis), sedangkan mengoperkannya sebagai prop dari route memaksa
 * empat route menjadi titik rakit hanya untuk satu nilai. Pola dan alasannya sama persis
 * dengan `usePendingOutboxCount` yang sudah berdiri sendiri di `sync`, `profile`, dan
 * `dashboard`.
 */
export function useCurrentTrip(): { data: Trip | null } {
  const { data } = useLiveQuery(tripsDao.activeTripQuery());
  return { data: useMemo(() => tripsDao.toTripDomain(data)[0] ?? null, [data]) };
}
