import { fieldMutationDeps } from "@/src/core/container";
import { pickupCargo, type PickupCargoInput } from "@/src/core/usecases/pickup-cargo";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Pengambilan cargo memenuhi ketiga kriteria conventions.md §4.6 sekaligus (uang/integritas
 * + tidak reversibel + sulit diuji lewat UI): ia MEMASUKKAN barang ke van, jadi logikanya
 * tinggal di `core/usecases` dan berkas ini hanya menyuntikkan rakitannya.
 */

export { FieldMutationError };

export const ambilCargo = (input: PickupCargoInput) => pickupCargo(fieldMutationDeps, input);
