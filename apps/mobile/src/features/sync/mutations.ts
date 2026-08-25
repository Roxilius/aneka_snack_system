import { outboxEntryDeps } from "@/src/core/container";
import { cancelMutation, DependentMutationsError } from "@/src/core/usecases/cancel-mutation";
import { retryMutation } from "@/src/core/usecases/retry-mutation";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara tab Sinkron dan kedua usecase antrean — layar tidak merakit
 * dependency sendiri.
 *
 * Keduanya diangkat ke `core/usecases` meski tak menyentuh uang secara langsung, sebab
 * kriteria conventions.md §4.6 terpenuhi lewat jalan lain: pembatalan MEMBUANG catatan
 * lapangan untuk selamanya (tidak reversibel, dan yang hilang bisa berupa penitikan stok
 * atau biaya yang sudah dibayar), dan keduanya bergantung pada aturan status antrean yang
 * mustahil diuji lewat UI dengan biaya wajar.
 */

export { FieldMutationError, DependentMutationsError };

export const batalkanMutasi = (clientId: string) => cancelMutation(outboxEntryDeps, clientId);

export const cobaLagiMutasi = (clientId: string) => retryMutation(outboxEntryDeps, clientId);
