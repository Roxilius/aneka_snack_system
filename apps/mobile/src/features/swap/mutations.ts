import { fieldMutationDeps } from "@/src/core/container";
import { swap, type SwapInput } from "@/src/core/usecases/swap";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Tukar barang memenuhi ketiga kriteria conventions §4.6: ia menggerakkan STOK ke dua arah,
 * tak bisa dibatalkan dari lapangan begitu terkirim, dan jalurnya melewati antrean offline.
 */

export { FieldMutationError };

export const submitSwap = (input: SwapInput) => swap(fieldMutationDeps, input);
