# Implementasi Owner Dashboard (web) — arah visual 1b “Karak Kaliang”

Lanjutan dari `README-IMPLEMENTASI.md` (Login). Struktur path sama dengan repo asli,
jadi berkas bisa disalin menimpa. Semua warna lewat kelas semantik — **tidak ada hex di
komponen**.

## 1. Dependensi

Tidak ada yang baru. `recharts@3` dan `lucide-react` sudah ada di `apps/web/package.json`.

## 2. Daftar berkas

### Shell & navigasi
| Berkas | Status |
|---|---|
| `src/shared/nav/nav-config.ts` | **ganti** — tambah `icon` (string) per item + `icon`/`shortTitle` per section untuk tab bawah |
| `src/shared/ui/nav-icons.ts` | **baru** — peta nama ikon → komponen Lucide |
| `src/shared/ui/sidebar-nav.tsx` | **ganti** — ikon + label, aktif memakai `primary-soft` |
| `src/shared/ui/bottom-nav.tsx` | **baru** — tab bawah <1024px, satu tab per grup, sasaran sentuh 48px |
| `src/shared/ui/app-shell.tsx` | **ganti** — sidebar 248px + topbar (sapaan, tanggal, ThemeToggle) + kaki identitas |
| `src/shared/ui/logout-button.tsx` | **ganti** — ikon saja |

### Dashboard
| Berkas | Status |
|---|---|
| `src/features/owner/dashboard/api/views.ts` | **ganti** — `?period=` + validasi `parseDashboardPeriod` |
| `src/features/owner/dashboard/components/dashboard-view.tsx` | **ganti** — KPI → grafik → daftar |
| `…/components/kpi-card.tsx` | **baru** |
| `…/components/sales-trend-card.tsx` | **baru** — area chart recharts |
| `…/components/dashboard-panels.tsx` | **baru** — produk terlaris, stok menipis, transaksi terbaru |
| `…/components/period-tabs.tsx` | **baru** — periode di URL, bukan state klien |
| `…/components/dashboard-skeleton.tsx` | **baru** |
| `…/components/dashboard-error.tsx` | **baru** |
| `…/index.ts` | **ganti** |
| `src/app/(owner)/owner/dashboard/page.tsx` | **ganti** — Suspense + skeleton per periode |
| `src/app/api/dashboard/owner/route.ts` | **ganti** — mock hormati `?period=`, tren 30 titik |

## 3. Keputusan yang tercermin di kode

1. **Periode ada di URL** (`/owner/dashboard?period=month`). Bisa di-bookmark, SSR memuat
   data yang benar sekali jalan, dan `Suspense key={period}` memunculkan skeleton saat
   berpindah. Default `month`; nilai asing → `month`.
2. **Hanya `totalSales` mengikuti periode.** Piutang, kas, dan trip aktif adalah posisi
   saat ini; `salesTrend` di kontrak selalu 30 hari. Ketiganya diberi `hint` eksplisit
   supaya angkanya tidak salah dibaca — ini pertanyaan pertama yang akan muncul dari
   Bapak Hasan kalau tidak ditulis.
3. **Skeleton = shell instan, angka menyusul.** Judul kartu, sidebar, dan tab bawah tidak
   menunggu API; hanya sembilan nilai §14.1 yang jadi balok, dengan tinggi sama seperti
   isi aslinya (tidak ada layout shift). Animasi pakai `animate-pulse` + `motion-reduce`.
4. **Gagal muat = banner, bukan halaman kosong.** Yang gagal satu request angka; navigasi
   harus tetap terlihat hidup. KPI tetap di tempatnya dengan strip “—”. “Coba lagi”
   memanggil `router.refresh()` (tanpa reload penuh).
5. **Tidak ada cache/data basi di web.** Pola “angka tersimpan 13:58” khusus mobile
   (keputusan offline-A). Web menampilkan jam render sebagai umur data: *“Angka per 14:32
   WIB”*.
6. **Warna grafik lewat `currentColor`.** Atribut presentasi SVG tidak selalu me-resolve
   `var(--…)`; wrapper `text-primary` + `currentColor` membuat mode gelap ikut benar tanpa
   hex di komponen.
7. **Versi mobile = web responsif**, bukan layar Expo baru: <1024px sidebar → tab bawah,
   KPI satu/dua kolom, tabel transaksi jadi kartu bertumpuk. Owner memakai ponsel untuk
   *melihat*; input tetap di web/desktop.

## 4. Sisa pekerjaan / butuh keputusan Anda

1. **Pembanding periode belum ada di kontrak.** Chip “naik 8% vs bulan lalu” tidak
   diimplementasikan. Kalau mau dipakai, tambahkan `previousTotalSales` di §14.1 →
   tempatnya sudah disiapkan di `children` KpiCard pertama.
2. **`lowStockCount` vs `lowStockItems`.** Kontrak mengirim keduanya; UI menampilkan
   `count` di badge dan `items` sebagai daftar. Kalau backend hanya mengirim 3 item
   teratas, tambahkan tautan “lihat semua” ke halaman stok.
3. **Rute `/owner/invoices` dan `/owner/trips`** ditautkan dari panel; halamannya belum
   ada (akan 404 sampai dibuat).
4. **Badge “2” di menu Trip** (mock) belum dipasang: nav-config statis, sedangkan
   `activeTrips` datang dari dashboard. Perlu context ringan atau fetch di layout —
   bilang kalau mau saya kerjakan.
5. Setelah menyalin: `pnpm lint && pnpm typecheck && pnpm test`.
