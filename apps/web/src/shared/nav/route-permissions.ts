import { PERMISSIONS } from "@anekasnack/constants";
import { OWNER_NAV, WAREHOUSE_NAV } from "./nav-config";

/**
 * Peta rute → permission, DITURUNKAN dari `nav-config` — bukan ditulis ulang.
 *
 * `nav-config` sudah memasangkan `href` dengan `permission` untuk menyaring menu. Bila tiap
 * halaman menyebut lagi permission-nya sendiri secara literal, ada dua sumber kebenaran yang
 * bisa berbeda tanpa ada yang gagal: menu menyembunyikan sesuatu yang halamannya justru
 * mengizinkan, atau sebaliknya. Dengan menurunkannya di sini, "siapa boleh melihat apa"
 * hanya ditulis di satu tempat.
 *
 * Ini gate UX, BUKAN kontrol keamanan — otorisasi sesungguhnya tetap di backend. Gunanya
 * memberi `/403` yang jelas alih-alih halaman yang terbuka lalu penuh panel gagal-muat.
 */

/**
 * Rute yang sengaja TIDAK muncul di menu tapi tetap perlu dijaga — mis. tujuan tautan
 * "lihat semua" dari sebuah panel dashboard. Ditulis terpisah supaya tetap terbaca sebagai
 * pengecualian, bukan entri menu yang lupa didaftarkan.
 */
const UNLISTED_ROUTE_PERMISSIONS: Record<string, string> = {
  /**
   * `invoice:read`, BUKAN `dashboard:view_owner`: layar ini dilayani `GET /invoices`
   * yang dijaga `invoice:read` (§8). Gate menu yang lebih longgar daripada gate
   * endpoint hanya memindahkan penolakan dari tempat yang bisa dijelaskan (menu
   * tersembunyi / `/403`) ke tempat yang tidak (panel gagal-muat di dalam layar).
   */
  "/owner/invoices": PERMISSIONS.INVOICE_READ,
  /**
   * Kuncinya ditulis PERSIS sebagai literal segmen `[id]`, bukan sebagai contoh URL:
   * `route-permissions.test.ts` mengumpulkan rute dengan membaca nama direktori di
   * `src/app` apa adanya, jadi hanya bentuk inilah yang cocok di kedua arah pemeriksaan.
   */
  "/owner/products/[id]": PERMISSIONS.PRODUCT_READ,
  /** Detail price code — tujuan tautan dari setiap baris daftar Harga Outlet (§4.6). */
  "/owner/pricing/[id]": PERMISSIONS.PRICE_CODE_READ,
  /**
   * Detail outlet — tujuan tautan dari nama outlet di daftar (§4.5).
   *
   * Gerbangnya `outlet:read`, bukan `invoice:read`: halaman ini TETAP berguna bagi
   * pengguna yang hanya boleh melihat identitas outlet (alamat, kontak, status).
   * Kartu penjualan/piutang/kunjungan yang di-gate sendiri di dalam halaman.
   */
  "/owner/outlets/[id]": PERMISSIONS.OUTLET_READ,
  /**
   * Detail rute — penyusun urutan kunjungan, tujuan tautan dari setiap baris daftar
   * Rute (§4.7). Gerbangnya `route:read`: menyunting susunan tetap dijaga
   * `route:update` DI DALAM halaman, sehingga pengguna yang hanya boleh melihat rute
   * tetap bisa membaca urutannya tanpa tombol naik/turun.
   */
  "/owner/routes/[id]": PERMISSIONS.ROUTE_READ,
};

export const ROUTE_PERMISSIONS: Readonly<Record<string, string>> = Object.freeze({
  ...Object.fromEntries(
    [...OWNER_NAV, ...WAREHOUSE_NAV]
      .flatMap((section) => section.items)
      .filter((item) => item.permission)
      .map((item) => [item.href, item.permission as string]),
  ),
  ...UNLISTED_ROUTE_PERMISSIONS,
});

/**
 * Permission yang wajib dimiliki untuk membuka `href`.
 *
 * Sengaja MELEMPAR untuk rute tak dikenal alih-alih mengembalikan `undefined`: halaman yang
 * lolos tanpa permission adalah kegagalan diam-diam yang justru ingin dicegah pola ini.
 * Salah ketik href tertangkap `route-permissions.test.ts` sebelum sampai ke browser.
 */
export function permissionForRoute(href: string): string {
  const permission = ROUTE_PERMISSIONS[href];
  if (!permission) {
    throw new Error(
      `Rute "${href}" tidak punya permission. Daftarkan di nav-config, atau di ` +
        `UNLISTED_ROUTE_PERMISSIONS bila memang sengaja tak muncul di menu.`,
    );
  }
  return permission;
}
