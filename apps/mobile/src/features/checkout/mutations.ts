import { fieldMutationDeps } from "@/src/core/container";
import { checkout, type CheckoutInput } from "@/src/core/usecases/checkout";
import { FieldMutationError } from "@/src/core/usecases/record-expense";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Checkout memenuhi ketiga kriteria conventions §4.6: ia menggerakkan STOK (barang gratis
 * keluar van), tak bisa dibatalkan dari lapangan begitu terkirim, dan jalurnya melewati
 * antrean offline.
 */

export { FieldMutationError };

export const submitCheckout = (input: CheckoutInput) => checkout(fieldMutationDeps, input);
