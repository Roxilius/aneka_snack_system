import { fieldMutationDeps } from "@/src/core/container";
import { createReceipt, type CreateReceiptInput } from "@/src/core/usecases/create-receipt";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Pembayaran memenuhi ketiga kriteria conventions §4.6 dengan taruhan tertinggi di antara
 * mutasi lapangan mana pun: ia UANG, tak bisa dibatalkan dari lapangan, dan jalurnya
 * melewati antrean offline.
 */

export { FieldMutationError };

export const submitPayment = (input: CreateReceiptInput) =>
  createReceipt(fieldMutationDeps, input);
