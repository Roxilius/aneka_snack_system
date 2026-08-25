import { fieldMutationDeps } from "@/src/core/container";
import {
  createQuotation,
  type CreateQuotationInput,
} from "@/src/core/usecases/create-quotation";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Stock in slip memenuhi ketiga kriteria conventions §4.6 tanpa perdebatan: ia menggerakkan
 * stok, menerbitkan tagihan, dan tak bisa dibatalkan dari lapangan.
 */

export { FieldMutationError };

export const submitSlip = (input: CreateQuotationInput) =>
  createQuotation(fieldMutationDeps, input);
