# ERD — diagram database untuk dbdiagram.io

Paste ke <https://dbdiagram.io/d>, lalu **Export → PNG/PDF** untuk ditempel ke
dokumen Word/PDF.

**Setiap berkas di-paste UTUH.** Tidak ada berkas yang harus disalin sebagian.

## ERD lengkap — `aneka-snack.dbml`

56 tabel dan 110 relasi dalam satu kanvas, termasuk garis lintas modul. Cocok
untuk lampiran A3/landscape, dan ini satu-satunya berkas yang menjawab
"modul ini menempel ke mana".

## Delapan diagram per modul

Satu berkas satu schema, isinya **murni tabel schema itu**. Relasi lintas modul
tidak digambar — garis panjang antar modul itulah yang membuat ERD 56 tabel
jadi jaring, dan tanpa garis itu tiap diagram terbaca sendirian dan muat di satu
gambar untuk disisipkan di badan tulisan.

| Berkas | Isi | Tabel | Relasi digambar | Relasi keluar (tak digambar) |
|---|---|---|---|---|
| `aneka-snack-01-auth.dbml` | identitas & RBAC | 5 | 4 | 0 |
| `aneka-snack-02-platform.dbml` | penomoran dokumen, idempotency | 2 | 0 | 1 |
| `aneka-snack-03-master.dbml` | kategori, produk, outlet, rute, price code | 8 | 7 | 2 |
| `aneka-snack-04-stock.dbml` | lokasi, produksi, mutasi, saldo, opname | 6 | 6 | 10 |
| `aneka-snack-05-trip.dbml` | trip, muat van, cargo, titip, top-up, biaya | 13 | 13 | 18 |
| `aneka-snack-06-sales.dbml` | kunjungan, slip, tagihan, kuitansi, FOC, swap | 18 | 21 | 24 |
| `aneka-snack-07-notification.dbml` | notifikasi in-app | 1 | 0 | 1 |
| `aneka-snack-08-reporting.dbml` | audit log, setting, bulk import | 3 | 0 | 3 |

Kedelapan berkas berjumlah tepat 56 tabel dan 51 relasi; 59 sisanya adalah
relasi lintas modul yang hanya ada di ERD lengkap.

Relasi yang dibuang tidak hilang dari catatan: tiap kolomnya tetap menyebut
tujuannya (mis. `virtual -> auth.users`), dan generatornya **gagal** bila ada
kolom lintas modul yang catatannya tidak menyebut tujuan — kolom UUID lintas
modul tanpa keterangan adalah persis kolom yang tak bisa ditelusuri pembaca
diagram ini. Kepala tiap berkas juga menyebut modul apa saja yang ditunjuknya.

> **Catatan sejarah.** Pernah ada satu berkas gabungan berisi 8 `Project` yang
> harus disalin per blok; di-paste utuh ia ditolak dbdiagram dengan 52 error.
> Berkas `.dbml` yang tidak bisa di-paste utuh adalah jebakan, bukan kenyamanan
> — DBML tidak bisa memuat delapan diagram terpisah dalam satu paste, sebab
> satu paste selalu satu kanvas. Delapan diagram berarti delapan berkas.

## Sumber kebenaran

`aneka-snack.dbml` dirakit dari [`db-migration/`](../../db-migration/) `V001..V016`
— **bukan** dari [`docs/DB_SCHEMA.md`](../DB_SCHEMA.md), yang sudah tertinggal
beberapa amandemen (refund dihapus 14 Agu 2026, `cargo_pickup_items` lahir
21 Agu 2026, `invoices.activity_id` 1 Sep 2026).

Kedelapan berkas per-schema **di-generate** dari berkas lengkap:

```
cd docs/erd
python build-per-schema.py
```

Jangan menyunting hasil generate — suntingannya hilang pada regenerasi
berikutnya. Yang disunting adalah `aneka-snack.dbml`, lalu jalankan ulang.

## Dua jenis relasi

Diagram membedakan keduanya lewat komentar pemisah:

- **`[FK]`** — punya `REFERENCES` di DDL PostgreSQL.
- **`[virtual]`** — TIDAK punya constraint. Relasi lintas modul sengaja
  dilepas (lihat catatan di `V001__initial_extensions_and_schemas.sql`): nama
  schema saja tidak memutus kopling, yang mengunci modul jadi satu deployment
  adalah *constraint*-nya. Integritasnya dijaga service lewat interface
  `*-client`. Garisnya digambar di ERD lengkap supaya terbaca sebagai satu
  sistem; di berkas per-schema ia hanya tertulis sebagai catatan kolom.

## Yang sengaja tidak digambar

- **`stock_movements.ref_id`** dan **`audit_logs.entity_id`** — keduanya
  polimorfik (menunjuk 12 dan 6 tabel berbeda tergantung `ref_type` /
  `entity_type`). Satu garis ke salah satunya akan menyesatkan pembaca.
- **Index pencarian** (trigram/GIN) — keputusan performa, bukan bentuk data.
  Yang ikut hanya index yang membawa arti skema: partial unique index dan
  `UNIQUE` komposit.
- Di kedelapan berkas per-schema, **seluruh relasi lintas modul** (59 dari
  110) — lihat bagiannya di atas. Pertanyaan "modul ini menempel ke mana"
  dijawab oleh ERD lengkap, bukan oleh berkas per-schema.
