import "server-only";
import type {
  CargoShipment,
  PageResponse,
  StockLocation,
  TopupRequest,
  Trip,
} from "@anekasnack/types";
import {
  cargoShipmentSchema,
  pageResponseSchema,
  stockLocationListSchema,
  topupRequestSchema,
  tripSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";

/** Read model layar Cargo GUDANG (§6.2). */

const qs = (params: Record<string, string | number | boolean | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export const CARGO_PAGE_SIZE = 20;

export async function listCargoView(
  page: number,
  status?: CargoShipment["status"],
): Promise<ApiResult<PageResponse<CargoShipment>>> {
  const path = `/api/cargo/shipments${qs({ page, size: CARGO_PAGE_SIZE, status })}`;
  return serverApiGet<PageResponse<CargoShipment>>(path, pageResponseSchema(cargoShipmentSchema));
}

/**
 * Satu kiriman — sumber halaman rincian `/warehouse/cargo/[id]`.
 *
 * `GET /cargo/shipments/{id}` (§6.2) membalas bentuk yang PERSIS sama dengan satu elemen
 * daftarnya, jadi skema zod-nya pun sama: `cargoShipmentSchema`. Sebelumnya rincian
 * dibaca dari respons daftar yang kebetulan sudah dimuat — bentuk yang memaksa seluruh
 * daftar dimuat ulang hanya untuk "lihat saja", dan yang membuat kiriman di luar halaman
 * yang sedang dibuka mustahil ditampilkan.
 */
export async function getCargoShipmentView(id: string): Promise<ApiResult<CargoShipment>> {
  return serverApiGet<CargoShipment>(`/api/cargo/shipments/${id}`, cargoShipmentSchema);
}

/** Lokasi gudang aktif — asal barang pada packing list kiriman. */
export async function listWarehouseLocationsView(): Promise<ApiResult<StockLocation[]>> {
  return serverApiGet<StockLocation[]>(
    `/api/stock/locations${qs({ type: "WAREHOUSE", isActive: true })}`,
    stockLocationListSchema,
  );
}

/**
 * Trip yang masih BERJALAN — tujuan kiriman cargo.
 *
 * Hanya `IN_PROGRESS`: cargo menyusul sales yang sudah di jalan. Trip `PLANNED` vannya
 * belum dimuat, jadi mengirimi cargo ke sana berarti barang tiba di loket sebelum
 * salesnya berangkat.
 */
export async function listRunningTripsView(): Promise<ApiResult<PageResponse<Trip>>> {
  return serverApiGet<PageResponse<Trip>>(
    `/api/trips${qs({ page: 0, size: 50, status: "IN_PROGRESS" })}`,
    pageResponseSchema(tripSchema),
  );
}

/**
 * Satu permintaan top-up — dibaca saat panel buat-cargo dibuka dari kotak masuk.
 *
 * §6.3 tak punya `GET /topup-requests/{id}`, jadi ia dicari dari satu halaman
 * permintaan yang masih `PENDING`. Itu cukup: panel ini hanya dibuka lewat tautan dari
 * kotak masuk, dan permintaan yang sudah tidak `PENDING` memang tak boleh dipenuhi lagi.
 */
export async function findPendingTopupView(
  id: string,
): Promise<ApiResult<TopupRequest | null>> {
  const res = await serverApiGet<PageResponse<TopupRequest>>(
    `/api/topup-requests${qs({ status: "PENDING", page: 0, size: 100 })}`,
    pageResponseSchema(topupRequestSchema),
  );
  return res.ok ? { ok: true, data: res.data.content.find((t) => t.id === id) ?? null } : res;
}
