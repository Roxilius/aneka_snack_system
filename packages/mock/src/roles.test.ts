import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, ROLE_PLATFORMS } from "@anekasnack/constants";
import { mockRoles } from "./master";

/**
 * Izin per role di `master.ts` adalah salinan tangan dari
 * `db-migration/V003__seed_initial_auth_data.sql`, dan salinan tangan menyimpang.
 * Ia memang pernah menyimpang: warehouse & sales lama-lama tinggal 6 izin sementara
 * seed memberi 12 dan 16. Selisih itu tidak menggagalkan apa pun — gejalanya cuma
 * menu yang tak muncul di mode mock (gudang tak pernah melihat Opname), dan baru
 * ketahuan setelah beralih ke backend nyata dan menu itu tiba-tiba ada.
 *
 * Jumlah di bawah diambil dari seed yang benar-benar dijalankan:
 *
 *   SELECT r.name, count(*) FROM auth.roles r
 *     JOIN auth.role_permissions rp ON rp.role_id = r.id
 *   GROUP BY r.name;
 *
 * Kalau seed berubah, angka di sini ikut merah — itulah gunanya. Jalankan query di
 * atas pada database hasil migrasi, lalu samakan kedua sisinya.
 */
const JUMLAH_IZIN_SEED = {
  // +8 pada 12 Agu 2026 (V003 §9.11, pemisahan izin per domain): `trip:read`,
  // `van_loading:create`, `expense:read`, `category:*` (4), `production_batch:create`.
  // +1 pada 13 Agu 2026: `van_loading:read` (`GET /trips/{id}/van-loadings`).
  // +1 pada 13 Agu 2026: `trip:read_own` (`GET /trips/current`) — owner ikut
  // mendapatnya lewat CROSS JOIN katalog, meski selalu membalas null baginya.
  // −2 pada 14 Agu 2026: `refund:create` & `refund:approve` dicabut bersama seluruh
  // fitur refund (V011 §3.9) — retur diselesaikan lewat swap barang.
  // +1 pada 15 Agu 2026: `receipt:create_office` (`POST /receipts/office`) — pembayaran
  // outlet yang masuk langsung ke rekening owner, di luar trip. OWNER-saja; kalau
  // SALES_STAFF di bawah ikut naik, artinya izin itu tersapu aturan
  // `p.resource IN (…, 'receipt')` di V003 dan itu bug seed, bukan angka yang perlu
  // disesuaikan di sini.
  // +1 pada 21 Agu 2026: `cargo:read_own` — owner ikut mendapatnya lewat sapuan
  // `p.resource IN ('topup','cargo','titip')`, meski ia sudah melihat semua kiriman
  // lewat `cargo:read`. SALES_STAFF di bawah TIDAK ikut naik: ia menukar `cargo:read`
  // dengan izin ini, bukan menambahnya. Kalau WAREHOUSE_STAFF ikut naik, artinya
  // action `read_own` tersapu aturan `p.action IN (…, 'read')` di V003 — itu bug seed,
  // bukan angka yang perlu disesuaikan di sini.
  // +1 pada 21 Agu 2026: `file:upload` (V003 §9.12, `POST /files/presign`) — KETIGA
  // role naik satu. Owner mendapatnya lewat sapuan PENUTUP di dasar V003, bukan dari
  // grant §9.12 itu sendiri; kalau angkanya tidak naik, artinya blok §9.12 tertaruh
  // SESUDAH sapuan itu dan owner terlewat.
  // +1 pada 23 Agu 2026: `balance_stock:read` (V003, `GET /balance-stock`). Hanya OWNER &
  // SALES_STAFF yang naik — gudang dikecualikan eksplisit dari seluruh keluarga `activity`
  // dan penjualan di V003, dan bila WAREHOUSE_STAFF ikut naik artinya pengecualian itu
  // bocor lewat klausa `p.action IN (…, 'read')`.
  // −1 pada 26 Agu 2026: `walk_in_sale:create` dicabut. Penjualan walk-in tak lagi punya
  // endpoint sendiri — ia kunjungan ber-`kind = WALK_IN` yang memakai `POST /activities`
  // → `/quotations` → `/receipts` → `/checkout`, seluruhnya berizin yang sudah ada.
  // WAREHOUSE_STAFF tidak ikut turun: ia memang tak pernah memegangnya.
  // +2 pada 29 Agu 2026: `swap:create` & `swap:read` (V003, §11.5). Hanya OWNER &
  // SALES_STAFF yang naik — gudang dikecualikan eksplisit lewat
  // `p.resource NOT IN (…, 'swap')`, dan bila WAREHOUSE_STAFF ikut naik artinya
  // pengecualian itu bocor lewat klausa `p.action IN (…, 'read')`.
  // −1 pada 2 Sep 2026: `outlet:approve` dicabut bersama seluruh alur persetujuan outlet
  // (V003). Outlet buatan sales lahir ACTIVE — koordinasinya sudah terjadi di luar sistem
  // sebelum formnya dibuka, dan gerbang persetujuan hanya menahan sales di daerah yang
  // justru tak punya sinyal untuk memintanya. WAREHOUSE_STAFF & SALES_STAFF tidak ikut
  // turun: keduanya memang tak pernah memegangnya.
  OWNER: 68,
  // Master data BACA-SAJA sejak 13 Agu 2026 (amandemen PRD FR-MD-02): `outlet:create/
  // update`, `product:create/update`, `category:create/update` dicabut dari gudang.
  // Angka ini dicocokkan ke seed V003 pada 14 Agu 2026 — fixture-nya sempat tertinggal
  // di 23 karena keenam izin itu tak ikut dihapus saat seed-nya diperketat.
  // +1 pada 21 Agu 2026: `file:upload` — gudang memotret bukti kiriman cargo & selisih
  // terima.
  WAREHOUSE_STAFF: 18,
  // +2: `category:read` & `expense:read`.
  // +1: `trip:read_own`. WAREHOUSE_STAFF sengaja TIDAK ikut naik — bila ia naik,
  // artinya action `read_own` tersapu aturan `p.action IN (…, 'read')` di V003,
  // dan itu bug seed, bukan angka yang perlu disesuaikan di sini.
  // −1 pada 14 Agu 2026: `refund:create` dicabut. `refund:approve` memang tak pernah
  // dipegang sales, jadi OWNER turun 2 sementara sales turun 1.
  // +1 pada 21 Agu 2026: `file:upload` — foto kunjungan, FOC, bukti transfer, swap,
  // dan struk biaya, kelimanya lewat satu endpoint presign.
  // −1 pada 26 Agu 2026: `walk_in_sale:create` dicabut — lihat catatan OWNER di atas.
  // +2 pada 29 Agu 2026: `swap:create` & `swap:read` — lihat catatan OWNER di atas.
  SALES_STAFF: 29,
} as const;

describe("mockRoles", () => {
  it.each(Object.entries(JUMLAH_IZIN_SEED))(
    "%s memegang izin sebanyak yang diberikan seed V003",
    (roleName, jumlah) => {
      const role = mockRoles.find((r) => r.name === roleName);
      expect(role, `role ${roleName} tidak ada di mockRoles`).toBeDefined();
      expect(role!.permissions).toHaveLength(jumlah);
    },
  );

  it("tidak memberi izin di luar katalog — salah ketik jadi izin yang tak pernah cocok", () => {
    const katalog = new Set<string>(ALL_PERMISSIONS);
    const asing = mockRoles.flatMap((role) =>
      (role.permissions as { resource: string; action: string }[])
        .map((p) => `${p.resource}:${p.action}`)
        .filter((value) => !katalog.has(value)),
    );
    expect(asing).toEqual([]);
  });

  it("OWNER memegang SELURUH katalog — seed memberinya lewat CROSS JOIN, bukan daftar pilihan", () => {
    const owner = mockRoles.find((r) => r.name === "OWNER");
    expect(owner!.permissions).toHaveLength(ALL_PERMISSIONS.length);
  });

  /**
   * Setiap role harus punya tepat satu platform yang jelas: role tanpa entri akan
   * ditolak login di kedua aplikasi (default deny), dan itu adalah kegagalan yang
   * paling membingungkan untuk didiagnosis — kredensial benar, tapi tidak ada
   * satu pun pintu yang terbuka.
   */
  it("setiap role punya platform yang terdaftar", () => {
    for (const role of mockRoles) {
      const platforms = ROLE_PLATFORMS[role.name as keyof typeof ROLE_PLATFORMS];
      expect(platforms, `role ${role.name} tidak punya platform`).toBeDefined();
      expect(platforms.length).toBeGreaterThan(0);
    }
  });
});
