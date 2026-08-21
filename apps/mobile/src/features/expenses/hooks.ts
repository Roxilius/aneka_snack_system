import { useMemo } from "react";
import type { Expense } from "@anekasnack/types";
import { tripExpensesDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";

/**
 * Screen → hook → DAO. Bacaan REAKTIF terhadap SQLite, jadi baris optimistic yang baru
 * ditulis usecase langsung muncul tanpa layar perlu tahu apa pun tentang outbox.
 *
 * Hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa membocorkan
 * bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan menangkapnya
 * karena memang tak ada impor yang salah.
 */
export function useTripExpenses(): { data: Expense[] } {
  const { data } = useLiveQuery(tripExpensesDao.expensesQuery());
  return { data: useMemo(() => tripExpensesDao.toDomain(data), [data]) };
}
