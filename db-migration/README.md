# db-migration — SQL skema & seed

Skema di-apply **manual** (keputusan 15 Jul 2026 — tanpa Flyway di runtime; backend
memakai `ddl-auto=validate`). Berkasnya tetap memakai penamaan gaya Flyway supaya bisa
dijalankan Flyway CLI bila dibutuhkan.

## Susunan

Satu berkas **init** dan satu berkas **seed** per schema. Berkas init memuat tabel,
index, DAN trigger `updated_at` milik schema itu — supaya semua yang menyangkut sebuah
tabel bisa ditemukan di satu tempat, bukan tersebar di tiga berkas.

| # | Berkas | Isi |
|---|---|---|
| V001 | `initial_extensions_and_schemas` | Prasyarat global: extension, `CREATE SCHEMA` ×8, fungsi `trg_set_updated_at()` |
| V002 | `initial_auth_schema` | `auth` — users, roles, permissions, refresh token |
| V003 | `seed_initial_auth_data` | Role, katalog permission, mapping per role, 3 user seed |
| V004 | `initial_platform_schema` | `platform` — penomoran dokumen, idempotency |
| V005 | `initial_master_schema` | `master` — kategori, produk, provinsi, price code, outlet, rute |
| V006 | `seed_initial_master_data` | Kategori & produk, 38 provinsi, rute, price code + isinya, 5 outlet |
| V007 | `initial_stock_schema` | `stock` — lokasi, batch, movement, saldo, opname |
| V008 | `seed_initial_stock_data` | 2 lokasi stok |
| V009 | `initial_trip_schema` | `trip` — trip, muat van, cargo, titip, top-up, biaya |
| V010 | `seed_initial_trip_data` | 1 trip berjalan |
| V011 | `initial_sales_schema` | `sales` — kunjungan, quotation, invoice, receipt, FOC (refund & saldo kredit dihapus 14 Agu 2026, §3.9) |
| V013 | `initial_notification_schema` | `notification` |
| V014 | `initial_reporting_schema` | `reporting` — audit log, system settings, bulk import, report exports |
| V015 | `seed_initial_reporting_data` | 12 system settings |
| V016 | `jobs_cleanup_audit_and_notifications` | Fungsi + jadwal pg_cron (opsional) |

> **`V012` sudah TIDAK ADA** (dihapus di commit `be9d043`). Nomornya sengaja dibiarkan
> bolong alih-alih menomori ulang V013+: nomor yang digeser membuat checksum Flyway di
> setiap database yang sudah ter-migrasi tidak cocok lagi. Akibat yang perlu disadari
> setelah reset: **tidak ada data seed penjualan** — tak ada kunjungan, quotation,
> invoice, maupun kuitansi. Layar yang kosong karena itu bukan layar yang rusak.

## Kenapa urutannya begitu

**DDL antar schema bebas urut** — tidak ada satu pun FK lintas schema (ditegakkan
`SchemaBoundaryIT`, yang membaca `pg_constraint` pada skema hasil migrasi). Yang wajib
duluan hanya V001: schema harus ada sebelum tabelnya, dan tiap init memasang trigger
yang memakai fungsi dari sana.

**Seed TIDAK bebas urut.** Ia menarik data lintas schema lewat JOIN, jadi urutannya
mengikuti ketergantungan itu:

```
auth ──► master ──┐
stock ────────────┼──► trip ──► sales
                  │
        (reporting berdiri sendiri)
```

- `master` butuh `auth` — outlet menyimpan `created_by_user_id` milik owner.
- `trip` butuh `auth` + `master` (rute) + `stock` (lokasi van).
- `sales` butuh `trip` (trip berjalan) + `master` (outlet & produk) + `auth` (sales).

Tiap berkas seed yang punya ketergantungan menuliskannya di headernya sendiri.

## Menjalankan

Urutannya ditentukan **nomor berkas**, dan semua alat di bawah mengandalkan urutan abjad.

> **Hentikan pemegang koneksi SEBELUM `DROP DATABASE`.** PgBouncer berjalan dengan
> `restart: unless-stopped`, jadi ia bisa hidup dari sesi sebelumnya dan menahan koneksi
> idle ke `aneka_snack` — dan `DROP DATABASE` lalu gagal dengan *"is being accessed by
> other users"*. Hal yang sama berlaku bila `mvn spring-boot:run` atau service `backend`
> masih hidup. Perintah di bawah karena itu diawali `docker compose stop backend pgbouncer`
> dan `pg_terminate_backend`; nyalakan lagi pooler-nya sesudah migrasi.

```bash
# Docker (yang dipakai sehari-hari; folder ini di-mount read-only ke /migrations)
docker compose stop backend pgbouncer
docker compose up -d postgres redis
docker exec aneka-snack-postgres psql -U postgres -d postgres \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='aneka_snack';" \
  -c "DROP DATABASE IF EXISTS aneka_snack;" -c "CREATE DATABASE aneka_snack;"
for f in $(ls V*.sql); do
  docker exec aneka-snack-postgres psql -U postgres -d aneka_snack -v ON_ERROR_STOP=1 -f "/migrations/$f"
done
```

> **Windows/PowerShell:** jalankan dari PowerShell, bukan Git Bash — Git Bash memelintir
> path `/migrations` jadi `C:/Program Files/Git/migrations`.

```powershell
docker compose stop backend pgbouncer
docker compose up -d postgres redis
docker exec aneka-snack-postgres psql -U postgres -d postgres `
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='aneka_snack';" `
  -c "DROP DATABASE IF EXISTS aneka_snack;" `
  -c "CREATE DATABASE aneka_snack;"

Get-ChildItem V*.sql | Sort-Object Name | ForEach-Object {
    docker exec aneka-snack-postgres psql `
      -U postgres `
      -d aneka_snack `
      -v ON_ERROR_STOP=1 `
      -f "/migrations/$($_.Name)"
}

docker compose up -d pgbouncer
```

> `V016` menulis `NOTICE: pg_cron tidak tersedia` pada image `postgres:16` polos. Itu
> keadaan yang diantisipasi berkasnya sendiri, bukan kegagalan migrasi — pembersihnya
> dijalankan lewat Spring `@Scheduled`.

Flyway CLI (opsional, `configfile.conf`): `flyway -configFiles=configfile.conf migrate`.

## Test

`PostgresIT`, `SchemaValidationIT`, dan `SchemaBoundaryIT` me-mount **seluruh folder ini**
ke `/docker-entrypoint-initdb.d/`, yang menjalankan setiap `*.sql` berurutan abjad.
Ketiganya tidak lagi menyebut nama berkas satu per satu: migrasi baru otomatis ikut
ter-load, dan tidak ada tiga tempat yang bisa lupa diperbarui. Berkas non-SQL di sini
(`configfile.conf`, `README.md`) diabaikan initdb.

## Menambah migrasi

Belum ada rilis produksi, jadi selama itu berkas boleh disunting langsung dan database
dibuat ulang dari nol. Setelah rilis: **migrasi immutable** — perubahan lewat berkas baru
bernomor berikutnya.

Menambah tabel ke schema yang sudah ada → sunting berkas `initial_<schema>_schema`-nya.
Menambah schema baru → satu berkas init + (bila perlu) satu seed, nomor menyusul di akhir
kecuali seed-nya jadi prasyarat seed lain.
