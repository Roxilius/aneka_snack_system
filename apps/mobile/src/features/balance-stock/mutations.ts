import { fieldMutationDeps } from "@/src/core/container";
import { balanceStock, type BalanceStockInput } from "@/src/core/usecases/balance-stock";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Balance stock adalah satu-satunya mutasi lapangan yang bisa menagih orang salah angka
 * tanpa terlihat rusak; pagarnya karena itu tinggal di usecase, bukan di layar.
 */

export { FieldMutationError };

export const submitBalance = (input: BalanceStockInput) =>
  balanceStock(fieldMutationDeps, input);
