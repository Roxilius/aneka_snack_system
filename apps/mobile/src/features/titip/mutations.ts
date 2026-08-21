import { fieldMutationDeps } from "@/src/core/container";
import { createTitip, type CreateTitipInput } from "@/src/core/usecases/create-titip";
import { pickupTitip, type PickupTitipInput } from "@/src/core/usecases/pickup-titip";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Keduanya memenuhi ketiga kriteria conventions.md §4.6 sekaligus (uang/integritas + tidak
 * reversibel + sulit diuji lewat UI): penitipan MENGELUARKAN barang dari van dan
 * pengambilan memasukkannya kembali. Logikanya karena itu tinggal di `core/usecases`, dan
 * berkas ini hanya menyuntikkan rakitannya.
 */

export { FieldMutationError };

export const titipkanBarang = (input: CreateTitipInput) => createTitip(fieldMutationDeps, input);

export const ambilTitipan = (input: PickupTitipInput) => pickupTitip(fieldMutationDeps, input);
