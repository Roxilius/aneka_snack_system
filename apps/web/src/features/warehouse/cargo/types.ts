/** HANYA view/form types — entity `CargoShipment` tetap di `@anekasnack/types`. */
import type { PackageType } from "@anekasnack/types";

/**
 * Satu baris DRAF packing list kiriman. Bentuknya sengaja sama dengan draf muat van
 * (`warehouse/trips`), tapi TIDAK dibagi lewat `shared/`: keduanya bisa menyimpang —
 * cargo boleh mengirim kondisi selain `GOOD`, muat van tidak.
 */
export interface CargoDraftRow {
  rowId: string;
  packageLabel: string;
  packageType: PackageType;
  productId: string;
  productName: string;
  qty: string;
  weightKg: string;
}

export interface CargoFormValues {
  tripId: string;
  /** Diisi saat panel dibuka dari kotak masuk top-up; kosong = kiriman tanpa diminta. */
  topupRequestId: string;
  sourceLocationId: string;
  expedition: string;
  trackingNo: string;
  destinationCity: string;
  destinationLoket: string;
  totalWeightKg: string;
  notes: string;
  items: CargoDraftRow[];
}
