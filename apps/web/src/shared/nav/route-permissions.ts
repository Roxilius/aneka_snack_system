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
   * Matriks izin satu peran (UC-O-14) — tujuan tautan dari setiap baris daftar Peran.
   *
   * Izinnya SAMA dengan daftarnya (`user:manage`), tidak seperti `/owner/pricing/[id]`
   * yang gerbang bacanya lebih longgar daripada gerbang suntingnya: §4.2 menjaga
   * KETIGA endpoint-nya dengan izin yang satu itu, jadi tak ada keadaan "boleh melihat
   * izin tapi tidak boleh mengubahnya" yang bisa ditegakkan backend. Gate yang lebih
   * longgar di sini hanya akan memajang halaman yang seluruh datanya dibalas 403.
   */
  "/owner/roles/[id]": PERMISSIONS.USER_MANAGE,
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
  /**
   * Detail trip — tujuan tautan dari setiap baris daftar Trip (§6.1). `trip:read`,
   * sama dengan daftarnya: tombol "Tutup trip" di dalamnya dijaga `trip:close`
   * tersendiri, jadi pengguna yang hanya boleh memantau tetap bisa membukanya.
   */
  "/owner/trips/[id]": PERMISSIONS.TRIP_READ,
  /**
   * Daftar & detail kunjungan satu trip (UC-O-18a) — `activity:read`, BUKAN `trip:read`.
   *
   * Keluarga izin yang berbeda dengan sengaja: kunjungan memuat lokasi GPS sales, catatan
   * lapangan, dan foto bukti — hak melihatnya harus bisa dicabut tanpa mencabut hak
   * membaca daftar trip. Nilai UANG dokumen di dalamnya digating `invoice:read` lagi,
   * terpisah, DI DALAM halaman detail.
   */
  /**
   * Pemantauan trip berjalan (UC-O-18b) — `trip:read`, sama dengan detail tripnya, dan
   * SENGAJA tidak `activity:read`.
   *
   * Yang dijawab halaman ini adalah pertanyaan tentang TRIP ("sudah sampai mana"), dan
   * sumbernya satu endpoint `GET /monitoring/trips/{id}` yang dijaga izin itu. Nilai UANG
   * dokumen di dalamnya digating `invoice:read` lagi, terpisah, DI DALAM halaman — pola
   * yang sama dengan halaman detail kunjungan.
   *
   * TANPA entri menu: pemantauan selalu tentang SATU trip, jadi ia tak punya arti sebagai
   * butir menu yang bisa dibuka tanpa memilih trip lebih dulu.
   */
  "/owner/trips/[id]/live-monitor": PERMISSIONS.TRIP_READ,
  "/owner/trips/[id]/activities": PERMISSIONS.ACTIVITY_READ,
  "/owner/trips/[id]/activities/[activityId]": PERMISSIONS.ACTIVITY_READ,
  /**
   * Detail piutang satu outlet (UC-O-20) — tujuan tautan dari setiap baris daftar
   * Piutang.
   *
   * `invoice:read`, izin yang SAMA dengan daftarnya: kedua sumber halaman ini
   * (`GET /receivables?outletId=` §13.1 dan `GET /invoices?outletId=&status=` §8.4)
   * dijaga izin itu. Gate menu yang lebih longgar daripada gate endpoint hanya
   * memindahkan penolakan dari tempat yang bisa dijelaskan (`/403`) ke tempat yang tidak
   * (dua kartu gagal-muat di halaman yang seolah terbuka). Tautan ke profil outlet DI
   * DALAM halaman digating `outlet:read` tersendiri.
   */
  "/owner/receivables/[outletId]": PERMISSIONS.INVOICE_READ,
  /**
   * Rincian performance satu sales (UC-O-23 §14.6) — tujuan tautan dari setiap baris
   * peringkat.
   *
   * `performance:view`, izin yang SAMA dengan daftarnya: kedua halaman dilayani endpoint
   * yang dijaga izin itu, dan halaman ini tidak punya satu pun bagian yang berdiri di
   * luarnya. Berbeda dari `/owner/outlets/[id]` yang justru menggating kartunya
   * sendiri-sendiri — di sana halamannya masih berguna tanpa angka uang, di sini seluruh
   * isinya memang penilaian.
   */
  "/owner/performance/[userId]": PERMISSIONS.PERFORMANCE_VIEW,
  /**
   * Penyusun packing list muat van (§6.1) — tujuan tautan dari setiap baris
   * `/warehouse/trips`. Sengaja tak muncul di menu: ia selalu tentang SATU trip, dan
   * entri menu tanpa id hanya bisa membawa pengguna ke halaman yang tak tahu trip mana.
   *
   * `van_loading:create`, bukan `stock:movement` (V003 §9.11) — izin lama itu juga
   * membuka mutasi manual tanpa dokumen, sehingga gate menu akan menjanjikan lebih
   * banyak daripada yang dikerjakan layarnya.
   */
  "/warehouse/trips/[id]/van-loadings": PERMISSIONS.VAN_LOADING_CREATE,
  /**
   * Rincian satu kiriman cargo (§6.2) — tujuan tautan "Rincian" dari setiap kartu
   * `/warehouse/cargo`. Tak bermenu: ia selalu tentang SATU kiriman, dan entri menu
   * tanpa id hanya bisa membawa pengguna ke halaman yang tak tahu kiriman mana.
   *
   * `cargo:read`, izin yang SAMA dengan daftarnya: halaman ini dilayani
   * `GET /cargo/shipments/{id}` yang dijaga izin itu, dan seluruh isinya sudah terbaca
   * sebagian di kartu daftar. Tidak ada bagian yang berdiri di luar izin itu — tak ada
   * satu pun aksi di halaman ini, sebab `cargo:pickup` milik SALES di lapangan.
   */
  "/warehouse/cargo/[id]": PERMISSIONS.CARGO_READ,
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
