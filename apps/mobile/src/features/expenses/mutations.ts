import { fieldMutationDeps } from "@/src/core/container";
import {
  FieldMutationError,
  recordExpense,
  type RecordExpenseInput,
} from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Pencatatan biaya memenuhi ketiga kriteria conventions.md §4.6 sekaligus (uang/integritas
 * + tidak reversibel + sulit diuji lewat UI), jadi logikanya tinggal di `core/usecases`
 * dan berkas ini hanya menyuntikkan rakitannya.
 */

export { FieldMutationError };

export const catatBiaya = (input: RecordExpenseInput) => recordExpense(fieldMutationDeps, input);
