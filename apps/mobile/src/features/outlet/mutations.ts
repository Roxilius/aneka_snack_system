import { fieldMutationDeps } from "@/src/core/container";
import { createOutlet, type CreateOutletInput } from "@/src/core/usecases/create-outlet";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Pendaftaran outlet memenuhi ketiga kriteria conventions.md §4.6: ia melahirkan ENTITAS
 * INDUK yang langsung ditunjuk dokumen uang berikutnya, tak bisa dibatalkan dari lapangan
 * begitu terkirim, dan jalurnya melewati antrean offline.
 */

export { FieldMutationError };

export const daftarkanOutlet = (input: CreateOutletInput) =>
  createOutlet(fieldMutationDeps, input);
