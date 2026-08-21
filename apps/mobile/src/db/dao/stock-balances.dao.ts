import { asc, eq } from "drizzle-orm";
import type { StockBalance } from "@anekasnack/types";
import { db } from "../client";
import { stockBalances } from "../schema/stock-balances";
import { stockBalanceToRow, stockBalancesToDomain } from "../mappers/stock-balances.mapper";

/**
 * DAO cache saldo stok (§5.3) — sumber layar "Muatan van" dan kartu muatan di Beranda.
 *
 * Hanya punya bentuk BACA + satu penulis: saldo berubah sebagai AKIBAT dokumen, tak
 * pernah ditulis langsung dari perangkat. Tidak ada `insertPending` seperti dokumen
 * lapangan, dan menyediakannya lebih dulu berarti memajang jalur yang tak bisa ditempuh.
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */
export const stockBalancesDao = {
  /**
   * Query saldo SATU lokasi yang belum dieksekusi — bentuk yang dibutuhkan `useLiveQuery`.
   *
   * Disaring per lokasi, berbeda dari `activitiesQuery()` yang sengaja tidak menyaring:
   * di sini penyaringan yang salah bukan sekadar baris berlebih, ia saldo GUDANG yang
   * ikut terbaca sebagai isi van. Pemanggilnya WAJIB melewatkan `deps: [locationId]` ke
   * `useLiveQuery`, kalau tidak langganan tetap menempel pada van trip sebelumnya.
   */
  balancesQuery(locationId: string) {
    return db
      .select()
      .from(stockBalances)
      .where(eq(stockBalances.locationId, locationId))
      .orderBy(asc(stockBalances.productName), asc(stockBalances.condition));
  },

  /** Row hasil `balancesQuery()` → domain. Dipakai hook reaktif. */
  toDomain: stockBalancesToDomain,

  listByLocation(locationId: string): StockBalance[] {
    return stockBalancesToDomain(this.balancesQuery(locationId).all());
  },

  /**
   * Potret saldo SATU lokasi: baris lokasi itu dibuang lebih dulu, lalu diisi ulang.
   *
   * Bukan `upsertMany`, dan bedanya menentukan di layar ini. Van yang dikosongkan saat
   * trip ditutup, atau produk yang habis terjual, TIDAK lagi punya baris di respons —
   * dengan upsert, baris lama menetap di perangkat dan sales membaca van yang masih
   * berisi barang yang sudah tidak ada. Kesalahan itu tidak terlihat sampai ada outlet
   * yang dijanjikan barang.
   *
   * Cakupannya dibatasi per lokasi: saldo lokasi lain tidak ikut terhapus oleh jawaban
   * yang memang tidak menyebutnya.
   */
  replaceForLocation(locationId: string, items: StockBalance[]): void {
    db.delete(stockBalances).where(eq(stockBalances.locationId, locationId)).run();
    for (const balance of items) {
      db.insert(stockBalances).values(stockBalanceToRow(balance)).run();
    }
  },
};
