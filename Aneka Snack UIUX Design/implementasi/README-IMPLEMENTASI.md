# Implementasi Login — arah visual 1b “Karak Kaliang”

Berkas di folder ini mengikuti **struktur path repo asli**, jadi bisa disalin langsung menimpa
berkas yang ada. Yang sudah disepakati:

| Keputusan | Pilihan |
|---|---|
| Arah visual | **1b Karak Kaliang** (hijau pandan-tua + netral kehijauan, radius kecil 4–8px) |
| Komposisi Login web | **1c full-bleed foto** — form melayang kiri, foto kanan |
| Perilaku offline mobile | **A** — login wajib online sekali, tanpa mode baca-saja |
| Switch tema | ikon saja (tanpa teks), gaya toggle; ada di Login + menu Setting |
| Huruf | Sora (display) · IBM Plex Sans (UI) · IBM Plex Mono (angka/`doc_no`) |

---

## 1. Dependensi yang perlu ditambah

```bash
# web — animasi
pnpm --filter web add framer-motion

# mobile — huruf UI (Reanimated & @expo/vector-icons sudah ada)
pnpm --filter mobile add @expo-google-fonts/ibm-plex-sans
```

`lucide-react` (web) dan `@expo/vector-icons` (mobile) sudah terpasang — ikon memakai keduanya,
tidak ada SVG gambar-tangan. Di mobile dipakai set **Feather**, yang merupakan leluhur Lucide,
sehingga garisnya sepadan dengan web.

## 2. Daftar berkas

### Token (satu sumber kebenaran)
| Berkas | Status |
|---|---|
| `packages/theme/src/tokens.ts` | **ganti** — palet Karak Kaliang (+ `accent` emas kunyit), radii kecil, `fonts`, `controlHeight`, `semanticColors` light+dark |
| `apps/web/src/app/globals.css` | **ganti** — mirror CSS var + `@theme inline` + util `.tabular` & `.login-cover` |
| `apps/mobile/global.css` | **ganti** — mirror CSS var (channel RGB, dukung `<alpha-value>`) |
| `apps/mobile/tailwind.config.js` | **ganti** — warna kini `rgb(var(--…))`, bukan hex kembar |

> Ubah brand cukup di `packages/theme/src/tokens.ts`, lalu salin nilainya ke dua berkas CSS.
> Komponen tidak boleh memuat hex — semua lewat kelas semantik (`bg-primary`, `text-hint`, …).

### Web
| Berkas | Status |
|---|---|
| `apps/web/src/app/fonts.ts` | **baru** — next/font (Sora, IBM Plex Sans, IBM Plex Mono) |
| `apps/web/src/app/(auth)/layout.tsx` | **ganti** — kanvas penuh (bukan kartu) |
| `apps/web/src/app/(auth)/login/page.tsx` | **ganti** — komposisi 1c + cap brand + ThemeToggle |
| `apps/web/src/features/auth/components/login-form.tsx` | **ganti** — shadcn Input/Button/Label + Framer Motion |
| `apps/web/src/shared/ui/theme-toggle.tsx` | **baru** — toggle ikon-saja, `.dark` di `<html>` + localStorage |
| `apps/web/src/components/ui/label.tsx` | **baru** |

Tambahkan tiga hal di `apps/web/src/app/layout.tsx`:

```tsx
import { fontVariables } from "./fonts";

// …
<html lang="id" suppressHydrationWarning>
  <head>
    {/* Cegah kedip tema saat first paint (baca localStorage sebelum hydrate). */}
    <script
      dangerouslySetInnerHTML={{
        __html: `try{var m=localStorage.getItem('asnack.theme');if(m==='dark'||(!m&&matchMedia('(prefers-color-scheme:dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`,
      }}
    />
  </head>
  <body className={fontVariables}>{children}</body>
</html>
```

Foto cover: taruh berkas di `apps/web/public/brand/login-cover.jpg`, lalu di `globals.css`
ubah `--login-cover: none` → `url("/brand/login-cover.jpg")`. Selama kosong, fallback motif
garis yang tampil (bukan kotak kosong).

### Mobile
| Berkas | Status |
|---|---|
| `apps/mobile/src/shared/theme/fonts.ts` | **baru** — `useAppFonts()` (IBM Plex Sans) |
| `apps/mobile/src/shared/theme/color-scheme.ts` | **baru** — `useTheme()` + `useThemeBootstrap()`, persist |
| `apps/mobile/src/services/preferences/index.ts` | **baru** — KV preferensi non-sensitif (backend expo-secure-store) |
| `apps/mobile/src/shared/hooks/use-online.ts` | **baru** — membungkus `services/network` |
| `apps/mobile/src/shared/ui/Button.tsx` | **ganti** — cva + Reanimated press-scale + spinner |
| `apps/mobile/src/shared/ui/Input.tsx` | **baru** — label + ikon + tombol mata |
| `apps/mobile/src/shared/ui/Banner.tsx` | **baru** — tone danger/success/warning/info |
| `apps/mobile/src/shared/ui/ThemeToggle.tsx` | **baru** — ikon-saja + rotasi Reanimated |
| `apps/mobile/src/services/storage/index.ts` | **ganti** — tambah kunci `lastEmail`, dipertahankan saat logout |
| `apps/mobile/src/features/auth/screens/LoginScreen.tsx` | **ganti** — offline A, email diingat, form di area jempol |

Tambahkan pemuatan huruf **dan** pemulihan tema di `apps/mobile/app/_layout.tsx`
(di samping gate migrasi yang sudah ada):

```tsx
import { useAppFonts } from "@/src/shared/theme/fonts";
import { useThemeBootstrap } from "@/src/shared/theme/color-scheme";
// …
const fontsLoaded = useAppFonts();
const themeReady = useThemeBootstrap();   // baca preferensi tema sebelum layar pertama
if (!success || !ready || !fontsLoaded || !themeReady)
  return /* … ActivityIndicator yang sudah ada … */;
```

Urutannya penting: tema diterapkan sebelum render pertama, jadi tidak ada kedip terang→gelap
saat app dibuka.

---

## 3. Yang TIDAK diubah

Alur data, routing, dan auth tetap apa adanya sesuai `CLAUDE.md`:

- Web tetap Server Action → `loginAction` → BFF `POST /api/auth/login` dengan
  `platform: "WEB"` + `rememberMe`; cookie `asnack_sid` diteruskan apa adanya.
- Tidak ada pemilihan role di form — tujuan diambil dari `role.name`
  (`WAREHOUSE_STAFF` → `/warehouse/dashboard`, selain itu `/owner/dashboard`).
- Mobile tetap `login()` dari `features/auth/session` (mock/http gated `env.useMock`).
- Tidak ada hex di komponen; `packages/*` tetap bebas React/DOM/IO.

## 4. Catatan & sisa pekerjaan

1. **Mode gelap mobile persist** lewat `services/preferences` (backend `expo-secure-store`,
   tanpa dependensi baru). Nilai tersimpan: `"light"` / `"dark"` / `"system"` — default
   `"system"` sehingga app mengikuti setelan Android sampai user memilih manual. Menu Setting
   nanti bisa menawarkan tiga opsi itu lewat `useTheme().setScheme`. Kalau kelak butuh
   penyimpanan lebih cepat (MMKV) atau non-terenkripsi (AsyncStorage), cukup ubah dua fungsi
   di `services/preferences/index.ts`.
2. **`lastEmail` bukan data sensitif** dan sengaja tidak dihapus saat logout. Kalau kebijakan
   Anda melarang, hapus filternya di `secureStorage.clearAll()`.
3. **“Lupa password?” masih UI saja** — belum ada endpoint di `API_CONTRACT.md`; teksnya
   mengarahkan menghubungi Owner.
4. Setelah menyalin, jalankan gate kualitas: `pnpm lint && pnpm typecheck && pnpm test`.
5. Layar berikutnya menyusul urutan yang Anda minta: **Owner/Warehouse Dashboard (web)** dan
   **Sales Home + SyncIndicator (mobile)** — dibangun di atas token & komponen di atas.
