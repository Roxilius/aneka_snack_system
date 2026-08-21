import "server-only";
import type { PageResponse, Product } from "@anekasnack/types";
import { pageResponseSchema, productSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";

/**
 * Pemilih produk untuk packing list kiriman cargo.
 *
 * Berkas TERSENDIRI, bukan disatukan ke `views.ts`: `features/*` dilarang saling impor,
 * jadi layar cargo tidak bisa meminjam pemilih produk milik `warehouse/trips`. Ini
 * duplikasi yang disengaja dan sadar — alternatifnya menurunkan pemilih produk ke
 * `shared/`, dan itu hanya benar bila bentuknya sudah terbukti sama di lebih dari dua
 * tempat.
 */
export async function searchProductsView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Product>>> {
  const sp = new URLSearchParams({ page: "0", size: String(size), isActive: "true", sort: "name,asc" });
  if (search) sp.set("search", search);
  return serverApiGet<PageResponse<Product>>(
    `/api/products?${sp.toString()}`,
    pageResponseSchema(productSchema),
  );
}

/**
 * Pagar bagi packing list yang tak masuk akal panjangnya. Kiriman cargo nyata memuat
 * segelintir produk; angka ini hanya menahan satu dokumen rusak agar tidak menembakkan
 * ratusan permintaan sekaligus, bukan batas yang diharapkan pernah tersentuh.
 */
export const PRODUCT_NAME_LOOKUP_LIMIT = 60;

/**
 * Peta `productId → nama` untuk halaman rincian kiriman (`/warehouse/cargo/[id]`).
 *
 * Baik `CargoShipmentResponse.items` maupun `receivedItems` hanya membawa `productId`,
 * dan `GET /products` tak punya penyaring `ids` — jadi nama dicari SATU PER SATU untuk
 * id yang benar-benar ada di kiriman yang sedang dibuka. Alternatifnya (memuat satu
 * halaman katalog lalu mencocokkan) lebih hemat permintaan tapi punya PLAFON: produk di
 * luar halaman itu kehilangan namanya diam-diam, dan yang tampil sebagai gantinya adalah
 * baris tanpa identitas yang tak bisa ditindaklanjuti gudang.
 *
 * Bentuk ini DINILAI ULANG saat rincian pindah dari panel ke rutenya sendiri (21 Agu
 * 2026) dan sengaja DIPERTAHANKAN — alasannya justru menguat. Dulu ia ronde kedua yang
 * menempel pada permintaan daftar; sekarang ia satu-satunya permintaan lanjutan di
 * halaman yang memang hanya tentang SATU kiriman berisi segelintir produk, dan ketepatan
 * namanya lebih murah daripada kehilangannya. Yang berubah hanya ongkos: pencariannya
 * tidak lagi menumpang halaman daftar yang dibuka semua orang.
 *
 * `GET /products/{id}` sengaja TIDAK disaring `isActive`: produk yang dinonaktifkan
 * setelah dikirim tetap harus punya nama di dokumen lama.
 *
 * Kegagalan per-id DITELAN, bukan menjatuhkan panel: produk yang sudah dihapus membalas
 * 404, dan satu baris tanpa nama jauh lebih ringan akibatnya daripada rincian selisih
 * yang menolak tampil. `labelProduk` (shared) yang mengaku tidak tahu untuk baris itu.
 */
export async function resolveProductNamesView(
  productIds: readonly string[],
): Promise<Record<string, string>> {
  const unique = [...new Set(productIds)].slice(0, PRODUCT_NAME_LOOKUP_LIMIT);

  const results = await Promise.all(
    unique.map(async (id) => {
      const res = await serverApiGet<Product>(`/api/products/${id}`, productSchema);
      return res.ok ? ([id, res.data.name] as const) : null;
    }),
  );

  const names: Record<string, string> = {};
  for (const entry of results) {
    if (entry) names[entry[0]] = entry[1];
  }
  return names;
}
