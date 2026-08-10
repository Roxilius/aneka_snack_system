# Build Mobile (Aneka Snack Sales)

Tiga jalur build APK/AAB. Semua profil selaras `apps/mobile/eas.json`.

## Profil env
| Profil | `EXPO_PUBLIC_API_BASE_URL` | Keterangan |
|---|---|---|
| `mock` / `preview-mock` | (kosong) | Mode mock — SQLite di-seed, tanpa backend |
| `sit` / `preview-sit` | dari Variable `ANEKASNACK_API_URL_SIT` | SIT/UAT |
| `production` / `production-aab` | dari Variable `ANEKASNACK_API_URL_PROD` | Rilis (APK + AAB) |

## 1) Lokal (dev)
```bash
pnpm mobile                                   # Expo start (mode mock bila .env kosong)
cd apps/mobile && pnpm build:apk:local        # EAS local build profil preview-mock
```

## 2) EAS Cloud (butuh akun Expo)
```bash
cd apps/mobile
npx eas-cli@latest build --platform android --profile preview-mock --no-wait
```
CI otomatis (`ci.yml`): dev→`preview-mock`, staging→`preview-sit`, tag `mobile-v*`→`production`+AAB.
Butuh secret **`EXPO_TOKEN`** (job di-skip bila kosong).

## 3) Gradle di GitHub Actions (tanpa kuota EAS) — direkomendasikan skripsi
Actions → **Mobile APK (Gradle)** → Run workflow → pilih branch + `profile`. Output artifact APK (14 hari).

### Secrets (Settings → Secrets and variables → Actions → Secrets)
| Secret | Isi |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | password keystore |
| `ANDROID_KEY_ALIAS` | alias key |
| `ANDROID_KEY_PASSWORD` | password alias |

### Variables (→ Variables)
| Variable | Isi |
|---|---|
| `ANEKASNACK_API_URL_SIT` | URL backend SIT (mis. `https://sit.api.example`) |
| `ANEKASNACK_API_URL_PROD` | URL backend produksi |

Buat keystore:
```bash
keytool -genkeypair -v -keystore release.jks -alias anekasnack \
  -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 release.jks     # → nilai ANDROID_KEYSTORE_BASE64
```

## Strategi branch & rilis
`dev → staging → main`. Tag rilis: `web-v*` (image web), `mobile-v*` (EAS production + AAB).
