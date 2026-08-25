import { fieldMutationDeps } from "@/src/core/container";
import { checkIn, type CheckInInput } from "@/src/core/usecases/check-in";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Check-in tinggal di `core/usecases` meski tak menyentuh uang: ia INDUK yang ditunjuk
 * seluruh dokumen kunjungan berikutnya, jadi id yang salah di sini menggantungkan seuntai
 * dokumen pada kunjungan yang tak pernah ada. Alasan lengkapnya ada di usecase-nya.
 */

export { FieldMutationError };

export const startVisit = (input: CheckInInput) => checkIn(fieldMutationDeps, input);
