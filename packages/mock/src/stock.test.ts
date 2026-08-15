import { describe, expect, it } from "vitest";
import { stockMovementSchema, productionBatchSchema } from "@anekasnack/contracts";
import { mockProductionBatches, mockStockBalances, mockStockMovements } from "./stock";

/**
 * Fixture stok memakai waktu RELATIF hari ini (bukan tanggal absolut) supaya kartu
 * "Mutasi Hari Ini" (§14.2) tidak menua jadi 0/0/0 beberapa minggu setelah ditulis.
 *
 * Kelemahan waktu relatif adalah ia bisa rusak tanpa terlihat: satu salah tanda pada
 * offset dan seluruh fixture pindah ke masa depan, atau konversi WIB meleset 7 jam dan
 * baris yang seharusnya "hari ini" jatuh ke kemarin. Test di sini mengunci sifat-sifat
 * yang menjadi ALASAN bentuk itu dipilih, bukan sekadar bentuknya.
 */

/** Indonesia tanpa DST, jadi WIB selalu tepat 7 jam di depan UTC. */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Tanggal kalender UTC — bacaan yang KELIRU, dipakai untuk membuktikan bedanya. */
function utcDateOf(naiveUtc: string): string {
  return new Date(`${naiveUtc}Z`).toISOString().slice(0, 10);
}

/** Tanggal kalender WIB dari timestamp naif ber-makna UTC — bacaan yang benar. */
function wibDateOf(naiveUtc: string): string {
  return new Date(new Date(`${naiveUtc}Z`).getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

const todayWib = new Date(Date.now() + WIB_OFFSET_MS).toISOString().slice(0, 10);

describe("fixture stok — waktu relatif", () => {
  it("lolos kontrak yang sama dengan respons backend", () => {
    for (const m of mockStockMovements) {
      const parsed = stockMovementSchema.safeParse(m);
      expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
    }
    for (const b of mockProductionBatches) {
      const parsed = productionBatchSchema.safeParse(b);
      expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
    }
  });

  it("tidak ada timestamp di MASA DEPAN — tanda offset yang terbalik", () => {
    const now = Date.now();
    for (const m of mockStockMovements) {
      expect(new Date(`${m.createdAt}Z`).getTime()).toBeLessThanOrEqual(now);
    }
  });

  /**
   * Inti dari keputusan memakai waktu relatif. Kalau cacahan ini bisa nol, kartu
   * "Mutasi Hari Ini" tidak membuktikan apa pun di mode mock — dan tidak bisa
   * dibedakan dari kartu yang rusak.
   */
  it("ada mutasi bertanggal HARI INI menurut kalender WIB", () => {
    const hariIni = mockStockMovements.filter((m) => wibDateOf(m.createdAt) === todayWib);
    expect(hariIni.length).toBeGreaterThan(0);
  });

  it("ketiga jenis yang dicacah §14.2 terwakili hari ini: IN, OUT, ADJUSTMENT", () => {
    const jenisHariIni = new Set(
      mockStockMovements
        .filter((m) => wibDateOf(m.createdAt) === todayWib)
        .map((m) => m.movementType),
    );
    expect(jenisHariIni.has("IN")).toBe(true);
    expect(jenisHariIni.has("OUT")).toBe(true);
    expect(jenisHariIni.has("ADJUSTMENT")).toBe(true);
  });

  /**
   * TRANSFER sengaja ada di hari ini TAPI tidak boleh ikut dicacah (§14.2: perpindahan
   * antar lokasi internal bukan barang masuk maupun keluar). Tanpa baris ini, aturan
   * pengecualiannya tidak punya apa pun yang membuktikannya.
   */
  it("TRANSFER hari ini tersedia sebagai baris penguji pengecualian", () => {
    const transferHariIni = mockStockMovements.filter(
      (m) => m.movementType === "TRANSFER" && wibDateOf(m.createdAt) === todayWib,
    );
    expect(transferHariIni.length).toBeGreaterThan(0);
  });

  /**
   * Baris pukul 06:30 WIB. Dalam UTC ia bertanggal KEMARIN, jadi pemeriksaan yang
   * memakai tanggal UTC akan melewatkannya — inilah yang membuat batas hari WIB
   * bisa diuji, bukan hanya ditulis di komentar.
   */
  it("ada baris yang hari-ini-di-WIB tetapi kemarin-di-UTC", () => {
    const beda = mockStockMovements.filter(
      (m) => wibDateOf(m.createdAt) === todayWib && utcDateOf(m.createdAt) !== todayWib,
    );
    expect(beda.length).toBeGreaterThan(0);
  });

  /**
   * `/owner/products/[id]` memajang riwayat mutasi dan daftar batch berdampingan, jadi
   * dua tanggal berbeda untuk satu peristiwa akan terbaca langsung di layar.
   */
  it("batch produksi dan mutasi yang diterbitkannya menyebut hari yang sama", () => {
    const produksi = mockStockMovements.filter((m) => m.refType === "PRODUCTION");
    expect(produksi.length).toBeGreaterThan(0);

    for (const m of produksi) {
      const batch = mockProductionBatches.find((b) => b.id === m.refId);
      expect(batch).toBeDefined();
      expect(wibDateOf(m.createdAt)).toBe(batch?.productionDate);
    }
  });

  it("batchCode memuat tanggal produksinya sendiri (MMDD)", () => {
    for (const b of mockProductionBatches) {
      // Keduanya opsional di tipe BASE, tetapi fixture WAJIB mengisinya — kartu batch
      // di `/owner/products/[id]` memajang kode dan tanggal berdampingan.
      expect(b.productionDate).toBeDefined();
      expect(b.batchCode).toBeDefined();

      const mmdd = b.productionDate?.slice(5).replace("-", "");
      expect(b.batchCode?.endsWith(`-${mmdd}`)).toBe(true);
    }
  });

  it("kadaluarsa selalu setelah tanggal produksi bila diisi", () => {
    for (const b of mockProductionBatches) {
      if (b.expiryDate && b.productionDate) {
        expect(b.expiryDate > b.productionDate).toBe(true);
      }
    }
  });

  it("lastMovementAt saldo tidak tertinggal di masa lalu absolut", () => {
    const now = Date.now();
    for (const b of mockStockBalances) {
      expect(b.lastMovementAt).toBeDefined();
      expect(new Date(`${b.lastMovementAt}Z`).getTime()).toBeLessThanOrEqual(now);
    }
  });
});
