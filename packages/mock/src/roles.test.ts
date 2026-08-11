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
  OWNER: 56,
  WAREHOUSE_STAFF: 16,
  SALES_STAFF: 24,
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
