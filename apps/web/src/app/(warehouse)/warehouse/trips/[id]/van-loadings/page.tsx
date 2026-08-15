import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { formatDate } from "@anekasnack/format";
import {
  PackingListEditor,
  VanContentsCard,
  getTripView,
  listStockAtLocationView,
  listVanLoadingsView,
  listWarehouseLocationsView,
} from "@/features/warehouse/trips";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { TripStatusBadge } from "@/shared/ui/trip-status-badge";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Muat van (§6.1) — penyusun packing list ber-DRAF.
 *
 * Rute TAK-BERMENU: ia selalu tentang SATU trip, dan entri menu tanpa id hanya bisa
 * membawa pengguna ke halaman yang tak tahu trip mana. Pintu masuknya `/warehouse/trips`.
 *
 * Dijaga `van_loading:create` (V003 §9.11) — bukan `stock:movement`, yang juga membuka
 * mutasi manual tanpa dokumen.
 *
 * Dua efek samping yang harus dipahami staf sebelum menekan Simpan: stok berpindah dari
 * gudang ke van, dan **trip berubah sendiri menjadi Berjalan**. Keduanya disebutkan di
 * layar, bukan hanya di dokumentasi.
 */
export default async function VanLoadingPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermissionPage(permissionForRoute("/warehouse/trips/[id]/van-loadings"));
  const { id } = await params;

  const trip = await getTripView(id);
  if (!trip.ok) {
    if (trip.status === 404) notFound();
    return (
      <>
        <PageHeader title="Muat Van" />
        <div className="p-4 lg:p-6">
          <LoadError failure={trip} />
        </div>
      </>
    );
  }

  const detail = trip.data;

  /**
   * Trip yang sudah SELESAI tidak boleh dimuat — backend menolaknya, dan menampilkan
   * penyusun packing list yang pasti gagal hanya membuang pekerjaan staf.
   */
  if (detail.status === "CLOSED") {
    return (
      <>
        <PageHeader title="Muat Van" />
        <div className="flex flex-col gap-4 p-4 lg:p-6">
          <BackLink />
          <p className="rounded-lg border border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
            Trip <strong className="text-foreground">{detail.routeName ?? "ini"}</strong> sudah
            ditutup. Van tidak bisa dimuat lagi.
          </p>
        </div>
      </>
    );
  }

  const warehouses = await listWarehouseLocationsView();

  if (!warehouses.ok) {
    return (
      <>
        <PageHeader title="Muat Van" />
        <div className="p-4 lg:p-6">
          <LoadError failure={warehouses} />
        </div>
      </>
    );
  }

  // Saldo dibaca dari gudang PERTAMA — instalasi ini punya satu gudang, dan peringatan
  // "melebihi stok" hanya panduan; keputusan akhir tetap milik backend. Dulu
  // `listWarehouseLocationsView()` dipanggil DUA KALI di satu `Promise.all` untuk
  // mendapatkan id ini; sekarang hasilnya dipakai ulang.
  const gudangUtama = warehouses.data[0];
  const stock = gudangUtama ? await listStockAtLocationView(gudangUtama.id, "GOOD") : null;

  const availableByProduct: Record<string, number> = {};
  const productNames: Record<string, string> = {};
  if (stock?.ok) {
    for (const balance of stock.data) {
      availableByProduct[balance.productId] =
        (availableByProduct[balance.productId] ?? 0) + balance.qty;
      if (balance.productName) productNames[balance.productId] = balance.productName;
    }
  }

  return (
    <>
      <PageHeader title="Muat Van" />
      <div className="flex flex-col gap-4 p-4 lg:p-6">
        <BackLink />

        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-semibold">
                {detail.routeName ?? "Rute terhapus"}
              </h1>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {detail.salesUserName ?? "Sales tidak diketahui"}
                {" · "}
                <span className="tabular">{formatDate(detail.plannedStartDate)}</span>
              </p>
            </div>
            <TripStatusBadge status={detail.status} />
          </div>

          {detail.status === "PLANNED" ? (
            <p className="mt-3 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              Menyimpan muat van akan memindahkan stok gudang ke van{" "}
              <strong className="text-foreground">dan mengubah status trip menjadi
              Berjalan</strong>. Tidak ada tombol &ldquo;mulai trip&rdquo; terpisah.
            </p>
          ) : (
            <p className="mt-3 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              Trip sudah berjalan, jadi ini <strong className="text-foreground">muat
              susulan</strong>: jumlah yang disimpan MENAMBAH di atas isi van sekarang,
              bukan menggantikannya. Muat susulan memang diperbolehkan — sales yang kembali
              ke gudang di tengah rute panjang bukan kasus aneh. Periksa daftar di bawah
              sebelum menyusun packing list.
            </p>
          )}
        </div>

        {/* Isi van dirakit dalam Suspense SENDIRI: ia dua permintaan tambahan, dan
            penyusun packing list di bawahnya tidak boleh ikut menunggu keduanya. */}
        <Suspense fallback={<VanContentsSkeleton />}>
          <VanContentsSection
            vanLocationId={detail.vanLocationId}
            tripId={id}
          />
        </Suspense>

        <PackingListEditor
          trip={detail}
          warehouses={warehouses.data}
          availableByProduct={availableByProduct}
          productNames={productNames}
        />
      </div>
    </>
  );
}

/**
 * Isi van + riwayat muatnya. Keduanya dimuat BERSAMAAN, dan kegagalan salah satunya tidak
 * menjatuhkan yang lain — kartu merender "—" untuk bagian yang gagal, mengikuti pola
 * `owner/outlets/[id]`.
 */
async function VanContentsSection({
  vanLocationId,
  tripId,
}: {
  vanLocationId: string;
  tripId: string;
}) {
  const [stock, loadings] = await Promise.all([
    // TANPA filter kondisi: barang rusak yang tertinggal di van justru yang menahan trip
    // ditutup, dan menyaring `GOOD` akan menampilkan van kosong tepat di kasus itu.
    listStockAtLocationView(vanLocationId),
    listVanLoadingsView(tripId),
  ]);

  return (
    <VanContentsCard
      stock={stock.ok ? stock.data : null}
      loadings={loadings.ok ? loadings.data : null}
    />
  );
}

function VanContentsSkeleton() {
  return (
    <div className="h-32 animate-pulse rounded-lg border border-border bg-card motion-reduce:animate-none" />
  );
}

function BackLink() {
  return (
    <Link
      href="/warehouse/trips"
      className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="size-4" />
      Kembali ke daftar trip
    </Link>
  );
}
