# Spike R-12 — Antrean Sinkronisasi Offline (Lapis A: Logika)

**Status: LULUS** — dijalankan 15 Juli 2026, `node run.mjs` → exit 0, kedelapan verifikasi lulus,
termasuk bukti **0 duplikat** pada skenario koneksi putus + retry.

## Pertanyaan risiko yang dijawab

[PRD §15 R-12](../../../docs/PRD.md): antrean sinkronisasi offline harus ditulis sendiri — tidak ada
pustaka React Native yang menyediakan type-safety + protokol antrean tanpa memaksakan skema sync-nya
sendiri. Spike ini membuktikan **rancangan antrean pada [PDD §11](../../../docs/PDD.md) benar**:
mesin status FR-OFFLINE-02/03, pengiriman berurutan, dan idempotency FR-OFFLINE-04.

Ini menopang **Tujuan Penelitian #11**: *"mencatat transaksi tanpa koneksi internet, lalu
menyinkronkannya tanpa duplikasi data."*

## Cara menjalankan

```bash
npm install
node run.mjs        # exit 0 = semua verifikasi lulus
```

| File | Peran |
|---|---|
| `db.mjs` | Skema Drizzle `pending_sync` persis FR-OFFLINE-02 |
| `mock-server.mjs` | Backend tiruan: envelope `ApiResponse<T>`, cache idempotency, skenario putus koneksi & 422 |
| `sync-worker.mjs` | Port rancangan PDD §11.3 — flush sekuensial, retry key-sama, FAILED tak memacetkan antrean |
| `run.mjs` | Skenario end-to-end 4 transaksi + verifikator |

## Skenario yang dibuktikan

| Transaksi | Simulasi | Hasil terverifikasi |
|---|---|---|
| A | normal | `SYNCED`, `remote_doc_no` terisi |
| B | **koneksi putus setelah server menyimpan, sebelum respons sampai** (kasus sinyal 1 bar paling berbahaya) | retry otomatis dengan **key yang sama** → server membalas dari cache idempotency → `SYNCED`, dan **insert di server tetap 1** |
| C | stok kurang | `422 STOCK_INSUFFICIENT` → `FAILED` + pesan error tercatat; **tidak** ter-insert |
| D | normal, setelah C gagal | `SYNCED` — antrean **tidak macet** oleh item FAILED (FR-OFFLINE-05) |

Urutan insert di server = urutan antrean (A, B, D) — pengiriman *in-order* terbukti (FR-OFFLINE-03).

## Dua aturan yang terbukti menjadi kunci

1. **Idempotency key dibawa dari baris antrean, bukan dibuat ulang saat retry.** Inilah satu-satunya
   hal yang membuat skenario B menghasilkan 1 insert, bukan 2. Kalau key dibuat ulang per percobaan,
   duplikat pasti terjadi.
2. **Flush sekuensial (`for…of`), bukan `Promise.all`.** Dokumen saling bergantung (receipt merujuk
   invoice hasil balance stock) — urutan wajib terjaga.

## Vonis untuk R-12

Rancangan antrean **valid dan dapat diimplementasikan tanpa pustaka sync pihak ketiga** — mitigasi
R-12 tervalidasi di tataran logika. Sisa risiko pindah ke integrasi perangkat (di bawah).

## Kenapa spike ini di Node, bukan React Native

Yang berisiko adalah **logika antrean**, bukan framework-nya. Drizzle dipilih karena API query-nya
identik antara driver `better-sqlite3` (Node — dipakai spike) dan `op-sqlite` (React Native — dipakai
aplikasi). Saat Construction, `sync-worker.mjs` di-port ke `apps/mobile/src/sync/` dengan hanya
mengganti baris pembukaan koneksi di `db.mjs`. Skenario putus-koneksi juga hanya bisa disimulasikan
deterministik dengan mock server yang kita kendalikan.

## Yang belum dibuktikan (butuh perangkat / backend nyata)

- Driver **op-sqlite** di HP Android (perilaku transaksi & kinerja di perangkat entry-level).
- Deteksi konektivitas nyata (`@react-native-community/netinfo`) sebagai pemicu flush.
- Sisi **backend sungguhan**: tabel `idempotency_keys` + interceptor Spring (kontrak yang ditiru
  mock server ini) — dibangun pada Construction Iterasi 1 (`snack-platform`).
- Antrean besar (NFR: ≥ 50 transaksi offline) — uji beban ringan saat integrasi.

## Catatan teknis

`process.exit()` di Windows memicu assertion libuv bila handle better-sqlite3 masih terbuka —
gunakan `process.exitCode` dan biarkan proses berakhir alami.

## Nasib kode ini

Spike = kode sekali pakai; folder ini **tidak** menjadi bagian sistem. Logika `sync-worker.mjs`
di-*port* ke aplikasi React Native saat Construction, lalu folder diarsipkan.
