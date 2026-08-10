# FE — Domain Layering (adaptasi ringkas untuk Aneka)

Cara data mengalir & tipe di-proyeksikan lintas lapisan. Ringkas; detail pola di [CLAUDE.md](../CLAUDE.md).

## BASE → View/Form
- `@anekasnack/types` = **BASE**, mengikuti DTO backend (termasuk denormalisasi & agregat yang
  BE komputasi, mis. `Product.categoryName`, `Invoice.outstandingAmount`).
- App **memproyeksi** dari BASE (`Pick`/omit) dan menambah:
  - Web: `*FormValues` / `*Stats` / `*View` di `features/*/types.ts` (BUKAN re-deklarasi entity).
  - Mobile: field **device-local** di lapisan `db/schema` (`synced`, outbox `clientId/idempotencyKey`).
- `@anekasnack/mock` menyimpan data **BASE** (dikonsumsi lapisan boundary; dihapus saat BE siap).

## Titik mapping BASE→view (satu tempat per entity)
- Web: `features/*/api/views.ts` (SSR view model) — divalidasi zod `@anekasnack/contracts` di boundary.
- Mobile: `db/mappers/*.mapper.ts` (row ⇄ BASE, MURNI & ber-test) dipakai `db/dao/*.dao.ts`.

> ⚠ **Tipe tabel DILARANG keluar dari lapisan `db/`.** `ProductRow` dkk adalah tipe yang
> di-infer Drizzle dari skema SQLite — mengganti nama kolom akan memecahkan layar bila ia
> bocor. Aturan konkretnya di [conventions.md §4.6](conventions.md).

## Agregat & uang
- Angka agregat/hitung (total penjualan, saldo, dsb) **SELALU dari BE** — FE paginasi, jangan hitung ulang.
- **Kecuali** matematika uang transaksi: pakai `@anekasnack/calc` (FIFO receipt §8.5, setoran trip §6.1,
  discrepancy opname §5.4) — ada golden fixtures + unit test (TDD).

## Validasi boundary (kedua mode)
- `@anekasnack/contracts` (zod) memvalidasi request/response/outbox di mode mock DAN real → mock tak bisa
  menyimpang dari kontrak. Web: `serverApiGet(path, schema)`. Mobile: `apiFetch(path, schema)`.

## Envelope & error
- Semua respons `ApiResponse<T>` (`@anekasnack/types`). Error bisnis → `errors.code` (§16.2) → cabang UI.
  Validasi 400 → field→message map → error field react-hook-form. Mapping code→pesan dipusatkan:
  web `shared/api/errors.ts`; konstanta `@anekasnack/constants` `ERROR_MESSAGES`.

## Sync (mobile)
- **Pull agregat** `/sync/pull` (§15.1) → upsert ke dao. **Push** per-endpoint dari outbox dalam urutan
  dependency (§15.3) + `X-Idempotency-Key`. Logic push ada di `core/usecases/push-outbox.ts`
  (di balik port, ber-test); mode mock dipilih sebagai **adapter** di `core/container.ts`, pull inert.
