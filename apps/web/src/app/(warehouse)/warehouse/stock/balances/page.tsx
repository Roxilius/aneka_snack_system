import { Suspense } from "react";
import {
  BalancesSkeleton,
  BalancesView,
  listBalancesView,
  listLocationsView,
  listLowStockView,
  parseBalanceQuery,
  type BalanceQuery,
} from "@/features/warehouse/stock/balances";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Saldo stok (§5.3) — berapa barang ada, di mana, dan dalam kondisi apa.
 *
 * BACA-SAJA. Saldo tidak pernah diubah dari sini: ia AKIBAT dari batch produksi, muat
 * van, penjualan, opname, dan mutasi manual — dan `StockMovementService` adalah
 * satu-satunya pintu perubahannya. Karena itu layar ini tidak punya Server Action, tidak
 * punya panel, dan tidak punya tombol simpan; pola yang sama dengan `/owner/forecast`.
 *
 * Tautan dari kartu "Stok Menipis" di dashboard gudang dan dari layar opname mendarat di
 * sini, jadi daftar low-stock-nya sengaja didatangkan ke atas alih-alih dibiarkan
 * terkubur di antara baris saldo yang diurut backend.
 */
export default async function StockBalancesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePermissionPage(permissionForRoute("/warehouse/stock/balances"));
  const query = parseBalanceQuery(await searchParams);

  return (
    <>
      <PageHeader
        title="Saldo Stok"
        subtitle="Posisi stok per produk, lokasi, dan kondisi"
      />
      <div className="p-4 lg:p-6">
        <Suspense
          key={`${query.locationId}|${query.condition}|${query.page}`}
          fallback={<BalancesSkeleton />}
        >
          <BalancesData query={query} />
        </Suspense>
      </div>
    </>
  );
}

/**
 * Tiga sumber dimuat BERSAMAAN; hanya kegagalan saldo yang menjatuhkan layar.
 *
 * Lokasi yang gagal hanya mengosongkan pilihan filter, dan low-stock yang gagal
 * dilaporkan sebagai "tidak bisa dimuat" — bukan disembunyikan, sebab banner yang diam
 * berbunyi persis seperti banner yang diam karena tak ada masalah.
 */
async function BalancesData({ query }: { query: BalanceQuery }) {
  const [balances, locations, lowStock] = await Promise.all([
    listBalancesView(query),
    listLocationsView(),
    listLowStockView(),
  ]);

  if (!balances.ok) return <LoadError failure={balances} />;

  return (
    <BalancesView
      balances={balances.data.content}
      metadata={balances.data.metadata}
      query={query}
      locations={locations.ok ? locations.data : []}
      lowStock={lowStock.ok ? lowStock.data : null}
    />
  );
}
