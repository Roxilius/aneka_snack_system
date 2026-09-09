import type { Outlet, OutletStatus } from "@anekasnack/types";
import type { OutletInsert, OutletRow } from "../schema/outlets";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk Outlet. Isi price code punya mapper-nya
 * sendiri (`price-codes.mapper.ts`) sejak harga berhenti menempel pada outlet (§4.6).
 * SATU-SATUNYA titik mapping untuk entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * File ini MURNI (hanya impor tipe, tak menyentuh `db/client` maupun driver) sehingga
 * bisa diuji di Node bersama `src/core/**`.
 */

/** Row → domain. Membuang field device-local (`synced`) yang bukan milik domain. */
export function outletToDomain(row: OutletRow): Outlet {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    city: row.city,
    provinceId: row.provinceId,
    // Kolom nullable → field opsional; `null` bukan bagian kontrak domain.
    provinceName: row.provinceName ?? undefined,
    // NULL di sini BERARTI sesuatu: outlet tanpa golongan harga memakai `basePrice`
    // untuk seluruh produk (§4.6 aturan 3). Dipetakan ke `undefined` mengikuti pola
    // field opsional lain di file ini — keduanya dibaca sama oleh resolver harga.
    priceCodeId: row.priceCodeId ?? undefined,
    code: row.code ?? undefined,
    contactPerson: row.contactPerson ?? undefined,
    contactPhone: row.contactPhone ?? undefined,
    latitude: row.latitude ?? undefined,
    longitude: row.longitude ?? undefined,
    // Kolom `text` polos di SQLite; vocabulary-nya dijaga backend + skema contracts.
    status: row.status as OutletStatus,
  };
}

export function outletsToDomain(rows: OutletRow[]): Outlet[] {
  return rows.map(outletToDomain);
}

/**
 * Domain → row.
 *
 * `synced` BAKU `true` — sumber yang lazim adalah `/sync/pull` (atau seed mock). Jalur
 * lokal memanggilnya dengan `false`: outlet yang didaftarkan sales dari lapangan (UC-S-05)
 * hidup di sini sebagai baris lokal sampai `POST /outlets` terkirim, dan pagar
 * `synced = true` di `replaceAll` itulah yang menjaganya dari sapuan potret sinkron.
 *
 * Nilai bakunya sengaja dipertahankan alih-alih menjadikannya argumen wajib: seluruh
 * pemanggil lama benar apa adanya, dan argumen wajib yang lupa diisi pada salah satunya
 * akan menghapus baris yang benar tanpa satu pun gejala.
 */
export function outletToRow(
  outlet: Outlet,
  synced = true,
  localCreatedAt: string | null = null,
): OutletInsert {
  return {
    id: outlet.id,
    code: outlet.code ?? null,
    name: outlet.name,
    address: outlet.address,
    city: outlet.city,
    provinceId: outlet.provinceId,
    provinceName: outlet.provinceName ?? null,
    priceCodeId: outlet.priceCodeId ?? null,
    contactPerson: outlet.contactPerson ?? null,
    contactPhone: outlet.contactPhone ?? null,
    latitude: outlet.latitude ?? null,
    longitude: outlet.longitude ?? null,
    status: outlet.status,
    synced,
    localCreatedAt,
  };
}
