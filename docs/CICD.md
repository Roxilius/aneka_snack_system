# CI/CD — Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 1.0 |
| **Tanggal** | 29 Juli 2026 |
| **Platform** | GitHub Actions |
| **Workflow** | [`ci.yml`](../.github/workflows/ci.yml) · [`backend-ci.yml`](../.github/workflows/backend-ci.yml) · [`mobile-apk.yml`](../.github/workflows/mobile-apk.yml) |

**Dokumen terkait:** [../CONTRIBUTING.md](../CONTRIBUTING.md) (alur branch & commit) ·
[BUILD-MOBILE.md](BUILD-MOBILE.md) (setup keystore & profil EAS) ·
[architecture.md](architecture.md) (artefak yang dihasilkan)

---

## Daftar Isi

1. [Ringkasan pipeline](#1-ringkasan-pipeline)
2. [`ci.yml` — frontend](#2-ciyml--frontend)
3. [`backend-ci.yml` — backend](#3-backend-ciyml--backend)
4. [`mobile-apk.yml` — APK via Gradle](#4-mobile-apkyml--apk-via-gradle)
5. [Matriks branch & rilis](#5-matriks-branch--rilis)
6. [Secrets & Variables](#6-secrets--variables)
7. [Menjalankan pipeline secara lokal](#7-menjalankan-pipeline-secara-lokal)
8. [Troubleshooting](#8-troubleshooting)
9. [Batasan saat ini](#9-batasan-saat-ini)

---

## 1. Ringkasan pipeline

| Trigger | Workflow | Yang berjalan |
|---|---|---|
| Pull request (apa pun) | `ci.yml` | `test` · `trivy-scan-config` · `trivy-scan-fs` · `guardian-scan` |
| Pull request menyentuh backend | `backend-ci.yml` | `build-test` (Maven + ArchUnit + IT) |
| Push ke `dev` | keduanya | Semua di atas + build image web (bila web berubah) + EAS `preview-mock` (bila mobile berubah) |
| Push ke `staging` | keduanya | Semua di atas + build image web + EAS `preview-sit` |
| Push ke `main` | keduanya | Pemeriksaan saja — tidak ada build artefak |
| Tag `web-v*` | `ci.yml` | Build image web (tag semver + `latest`) + `post-build-scan` |
| Tag `mobile-v*` | `ci.yml` | EAS build `production` (APK) + `production-aab` (AAB) |
| Manual | `mobile-apk.yml` | Build APK via Gradle di runner — tanpa kuota EAS |

**Pola "skripsi-friendly":** job yang membutuhkan akun pihak ketiga (GitGuardian, Expo) di-guard
dengan `if: ${{ env.X != '' }}`. Bila secret-nya kosong, step-nya **di-skip** dan pipeline inti
(test/typecheck/lint/build + Trivy) **tetap hijau**. Repo bisa dijalankan tanpa akun apa pun.

Kedua workflow utama memakai `concurrency` dengan `cancel-in-progress: true`, jadi push beruntun
ke branch yang sama membatalkan run sebelumnya.

---

## 2. `ci.yml` — frontend

Trigger: setiap `pull_request`; push ke `main`/`dev`/`staging`; tag `web-v*`/`mobile-v*`.

### Job `changes`

`dorny/paths-filter@v3` menentukan komponen mana yang terpengaruh, agar build artefak tidak
berjalan sia-sia.

| Output | Terpicu oleh |
|---|---|
| `shared` (anchor) | `packages/**`, `pnpm-lock.yaml`, `package.json`, `pnpm-workspace.yaml`, `.npmrc`, `turbo.json`, `.github/workflows/ci.yml` |
| `web` | `shared` + `apps/web/**` |
| `mobile` | `shared` + `apps/mobile/**` |

Perubahan pada `packages/**` menandai **web dan mobile** sekaligus — memang benar, karena keduanya
mengonsumsi paket itu.

### Job `test` — selalu jalan

```
pnpm/action-setup@v4 (11.5.3) → setup-node@v4 (Node 22, cache pnpm)
→ pnpm install --frozen-lockfile
→ pnpm typecheck
→ pnpm lint
→ pnpm test
```

Ketiga task terakhir dijalankan Turborepo lintas workspace. `--frozen-lockfile` memastikan
`pnpm-lock.yaml` benar-benar konsisten dengan `package.json` — install akan **gagal**, bukan
memperbaiki diam-diam.

### Job keamanan — selalu jalan

| Job | Cakupan | Perilaku |
|---|---|---|
| `trivy-scan-config` | Misconfiguration IaC (Dockerfile, compose, workflow) | `exit-code: 1` → **memblokir** pada HIGH/CRITICAL |
| `trivy-scan-fs` | Vulnerability dependency di filesystem | `exit-code: 1`, `ignore-unfixed: true` |
| `guardian-scan` | Secret scanning (GitGuardian, `fetch-depth: 0`) | Di-skip bila `GITGUARDIAN_API_KEY` kosong |

Ambang severity diatur satu tempat: `env.TRIVY_SEVERITY: "HIGH,CRITICAL"`.

### Job `build-image` — dev/staging/tag

Berjalan bila: push tag `web-v*`, **atau** push ke `dev`/`staging` dengan `changes.outputs.web == 'true'`.
Butuh `test` + kedua Trivy hijau lebih dulu.

- Nama image: `ghcr.io/<owner-lowercase>/anekasnack-web`
- Tag via `docker/metadata-action@v5`: nama branch · semver dari tag `web-v(x.y.z)` · `latest`
  (khusus tag)
- Build dari `apps/web/Dockerfile` dengan context **root repo** (butuh `packages/*`)
- Cache layer GitHub Actions (`type=gha`, `mode=max`)

### Job `post-build-scan`

Memindai image yang **baru saja dipush**, dirujuk **by digest** (bukan tag) agar yang dipindai
persis artefak yang dihasilkan. `exit-code: 1` pada HIGH/CRITICAL.

### Job mobile — EAS cloud

| Job | Kondisi | Profil EAS |
|---|---|---|
| `mobile-dev` | push `dev` + mobile berubah | `preview-mock` |
| `mobile-staging` | push `staging` + mobile berubah | `preview-sit` |
| `mobile-production` | tag `mobile-v*` | `production` (APK) + `production-aab` (AAB) |

Semua memakai `--no-wait`: CI hanya **mengantrikan** build di EAS lalu selesai — tidak menunggu
hasilnya. Step build di-skip bila `EXPO_TOKEN` kosong.

---

## 3. `backend-ci.yml` — backend

Workflow **baru**, mengisi lubang terbesar pipeline: sebelumnya Maven tidak pernah dibangun di CI,
sehingga `ArchitectureTest` — penjaga batas modular monolith — tidak pernah dijalankan otomatis.

Trigger: setiap `pull_request`; push ke `main`/`dev`/`staging`.

### Job `changes`

Filter agar job di-skip untuk PR yang hanya menyentuh frontend:

```
aneka-snack-system/**
snack-common/**
db-migration/**
.github/workflows/backend-ci.yml
```

`db-migration/**` ikut masuk karena `PostgresIT` memuat SELURUH folder itu ke container — perubahan
migrasi memang bisa mematahkan test.

### Job `build-test`

| # | Step | Alasan |
|---|---|---|
| 1 | `actions/checkout@v4` — **checkout penuh** | `PostgresIT` menyalin folder `../../db-migration` lewat `MountableFile.forHostPath`; sparse-checkout akan memutusnya |
| 2 | `actions/setup-java@v4` — Temurin 21, `cache: maven` | Java 21 LTS sesuai `<java.version>` di parent pom |
| 3 | `mvn install -DskipTests -f snack-common/pom.xml` | `snack-common:1.0.0` adalah artefak **mandiri**, bukan modul reactor — harus ada di `~/.m2` sebelum reactor di-resolve. Versinya **tunggal** dan sengaja tidak di-bump tiap penambahan (21 Agu 2026), jadi step ini wajib jalan setiap kali isinya berubah |
| 4 | `mvn test -f aneka-snack-system/pom.xml` | Satu perintah mencakup semuanya (lihat di bawah) |
| 5 | Upload `surefire-reports` bila `failure()` | Kegagalan test bisa didiagnosis tanpa reproduksi lokal |

**Mengapa cukup `mvn test`, tanpa `verify`:** poms `snack-platform`, `snack-master`, dan `snack-app`
menambahkan `**/*IT.java` ke `<includes>` surefire. Jadi satu perintah menjalankan unit test,
controller slice, **ArchUnit**, dan seluruh integration test Testcontainers sekaligus. Tidak ada
plugin failsafe di project ini — sengaja.

Runner `ubuntu-latest` menyediakan Docker daemon, jadi Testcontainers (`postgres:16`) berjalan
tanpa setup tambahan.

**Mengapa workflow terpisah, bukan job tambahan di `ci.yml`:** toolchain Java dan Node tidak
saling mengunci, run backend tidak menunggu install pnpm, dan status check backend terbaca sendiri
di daftar PR.

---

## 4. `mobile-apk.yml` — APK via Gradle

Jalur build APK **tanpa kuota atau antrian EAS** — direkomendasikan untuk kebutuhan skripsi.

Trigger: `workflow_dispatch` dengan input `profile` (`mock` | `sit` | `production`).
Actions → **Mobile APK (Gradle)** → Run workflow → pilih branch + profil.

```
setup pnpm 11.5.3 + Node 22 + JDK 17 + Gradle
→ pnpm install --frozen-lockfile
→ set EXPO_PUBLIC_API_BASE_URL sesuai profil (dari Repository Variables)
→ npx expo prebuild --platform android --no-install
→ decode keystore dari secret + append signingConfigs ke app/build.gradle
→ ./gradlew assembleRelease --no-daemon
→ upload artifact APK (retensi 14 hari)
```

Catatan:

- **JDK 17** di sini (bukan 21) — mengikuti kebutuhan Android Gradle Plugin, berbeda dari backend.
- Profil `mock` **tidak** menyetel `EXPO_PUBLIC_API_BASE_URL`; kosong berarti aplikasi berjalan
  dalam mode mock dengan SQLite ter-seed.
- Profil `sit`/`production` **gagal cepat** dengan pesan `::error::` bila Variable URL-nya belum
  diisi — lebih baik daripada menghasilkan APK yang menunjuk ke tempat yang salah.
- Direktori `apps/mobile/android` adalah output prebuild yang ephemeral dan **tidak** di-commit
  (ada di `.gitignore`).

---

## 5. Matriks branch & rilis

Model branch: **`dev` → `staging` → `main`**.

| Ref | Web | Mobile | Backend |
|---|---|---|---|
| PR | test + lint + typecheck + Trivy | idem | `mvn test` (bila backend berubah) |
| `dev` | Build image → GHCR, tag = `dev` | EAS `preview-mock` (APK) | `mvn test` |
| `staging` | Build image → GHCR, tag = `staging` | EAS `preview-sit` (APK) | `mvn test` |
| `main` | Pemeriksaan saja | Pemeriksaan saja | `mvn test` |
| Tag `web-v1.2.3` | Image tag `1.2.3` + `latest` + scan by digest | — | — |
| Tag `mobile-v1.2.3` | — | EAS `production` (APK) + `production-aab` (AAB) | — |

**Rilis tidak terjadi dari branch `main`, melainkan dari tag.** `main` adalah cerminan kode yang
sudah dirilis; tag-lah yang memicu pembuatan artefak.

```bash
git tag web-v1.2.3    && git push origin web-v1.2.3
git tag mobile-v1.2.3 && git push origin mobile-v1.2.3
```

### Profil env mobile

| Profil EAS | `EXPO_PUBLIC_API_BASE_URL` | Keterangan |
|---|---|---|
| `preview-mock` / input `mock` | (kosong) | Mode mock — SQLite ter-seed, tanpa backend |
| `preview-sit` / input `sit` | dari `ANEKASNACK_API_URL_SIT` | SIT/UAT |
| `production` / `production-aab` | dari `ANEKASNACK_API_URL_PROD` | Rilis — APK + AAB |

---

## 6. Secrets & Variables

Settings → Secrets and variables → Actions.

### Secrets

| Secret | Wajib? | Dipakai | Bila kosong |
|---|---|---|---|
| `GITHUB_TOKEN` | otomatis | Login GHCR di `build-image` | — (disediakan GitHub) |
| `GITGUARDIAN_API_KEY` | opsional | `guardian-scan` di `ci.yml` | Step di-skip, pipeline tetap hijau |
| `EXPO_TOKEN` | opsional | Job `mobile-*` di `ci.yml` | Step di-skip, pipeline tetap hijau |
| `ANDROID_KEYSTORE_BASE64` | untuk `mobile-apk.yml` | Signing release | Workflow **gagal** dengan pesan eksplisit |
| `ANDROID_KEYSTORE_PASSWORD` | untuk `mobile-apk.yml` | Signing release | Gradle gagal |
| `ANDROID_KEY_ALIAS` | untuk `mobile-apk.yml` | Signing release | Gradle gagal |
| `ANDROID_KEY_PASSWORD` | untuk `mobile-apk.yml` | Signing release | Gradle gagal |

### Variables

| Variable | Wajib? | Dipakai |
|---|---|---|
| `ANEKASNACK_API_URL_SIT` | untuk profil `sit` | URL backend SIT |
| `ANEKASNACK_API_URL_PROD` | untuk profil `production` | URL backend produksi |

URL sengaja disimpan sebagai **Variable**, bukan Secret — URL bukan rahasia, dan Variable bisa
dibaca ulang untuk verifikasi.

Membuat keystore:

```bash
keytool -genkeypair -v -keystore release.jks -alias anekasnack \
  -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 release.jks     # → nilai ANDROID_KEYSTORE_BASE64
```

> File `*.jks` / `*.keystore` **tidak boleh di-commit** — sudah ditutup `.gitignore`.

Setup lengkap: [BUILD-MOBILE.md](BUILD-MOBILE.md).

---

## 7. Menjalankan pipeline secara lokal

Jalankan sebelum push agar tidak menunggu CI menemukan hal yang sudah bisa ditemukan di laptop.

**Setara job `test` (`ci.yml`):**

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
```

**Setara job `build-test` (`backend-ci.yml`)** — butuh Docker berjalan:

```bash
mvn -B -ntp install -DskipTests -f snack-common/pom.xml
mvn -B -ntp test -f aneka-snack-system/pom.xml
```

Tanpa Docker, sebagian besar tetap bisa dibuktikan:

```bash
mvn -B -ntp test-compile -f aneka-snack-system/pom.xml
mvn -B -ntp test -f aneka-snack-system/pom.xml -pl snack-app \
    -Dtest=ArchitectureTest -DfailIfNoTests=false
```

**Setara `trivy-scan-fs`:**

```bash
docker run --rm -v "$PWD":/src aquasec/trivy fs --scanners vuln \
  --severity HIGH,CRITICAL --ignore-unfixed /src
```

**Setara `build-image`:**

```bash
docker build -f apps/web/Dockerfile -t anekasnack-web:local .
```

> Windows: bila `pnpm <task>` bentrok EPERM lockfile, jalankan
> `./node_modules/.bin/turbo run <task>`.

---

## 8. Troubleshooting

| Gejala | Penyebab | Perbaikan |
|---|---|---|
| `pnpm install --frozen-lockfile` gagal di CI, sukses di lokal | `pnpm-lock.yaml` tidak sinkron dengan `package.json` | `pnpm install` lokal, commit lockfile-nya |
| Trivy memblokir merge | Ditemukan CVE HIGH/CRITICAL | Perbaiki versinya; bila belum ada patch, tambahkan pin di blok `overrides` `pnpm-workspace.yaml` (pola ini sudah dipakai untuk ~9 CVE) atau `.trivyignore` **berikut alasan dan tanggal review** |
| `backend-ci` gagal: `Could not resolve com.anekasnack:snack-common` | Step install `snack-common` gagal/terlewat | Pastikan step 3 hijau; lokal: `mvn install -f snack-common/pom.xml` |
| `*IT` gagal: `Could not find a valid Docker environment` | Docker daemon mati | Jalankan Docker Desktop. Lokal bisa dilewati sementara dengan `-Dtest=…` |
| `*IT` gagal: file `V001` tidak ditemukan | Checkout parsial / dijalankan dari direktori yang salah | Gunakan checkout penuh; jalankan Maven dari root reactor atau dengan `-f` |
| Boot backend gagal: schema validation | Migrasi belum di-apply, atau entity tidak cocok | `cd db-migration && flyway migrate`; bila mengubah berkas migrasi: `docker compose down -v` lalu migrate ulang |
| `mobile-*` selalu di-skip | `EXPO_TOKEN` kosong | Normal & disengaja. Pakai `mobile-apk.yml` bila butuh APK |
| `mobile-apk.yml` gagal di step keystore | Secret Android belum diisi | Ikuti [BUILD-MOBILE.md](BUILD-MOBILE.md) |
| `build-image` gagal `denied` saat push GHCR | Permission `packages: write` atau visibilitas package | Cek `permissions:` di job; set visibilitas package di Settings repo |

---

## 9. Batasan saat ini

Disebutkan eksplisit agar tidak disangka sudah ada:

- **Tidak ada auto-deploy.** Image web berhenti di GHCR; tidak ada step yang men-deploy ke server.
  Backend belum punya job build image sama sekali di CI (`aneka-snack-system/Dockerfile` hanya
  dipakai lokal via compose).
- **Tidak ada coverage gate** — jacoco belum dipasang di pom manapun, dan tidak ada ambang minimum.
- **Tidak ada e2e test** (Playwright/Detox) di pipeline.
- **`pnpm test` kini mencakup kedua app.** Cakupannya: `packages/{calc,contracts,format}`,
  `apps/mobile` (`src/core/**` + `src/db/mappers/**`), dan `apps/web` (`src/shared/**`).
  Yang BELUM diuji: komponen/hook RN, DAO, Server Component/Action, dan view-model —
  semuanya butuh runtime framework.
- **`pnpm lint` kini menyentuh seluruh workspace** (7 paket + web + mobile). Sebelumnya
  `packages/*` tidak punya script `lint` sama sekali sehingga dilewati diam-diam.
- **Tidak ada branch protection otomatis.** Kewajiban "CI hijau sebelum merge" saat ini adalah
  disiplin, bukan aturan yang ditegakkan — aktifkan di Settings → Branches bila diinginkan.
- **Migrasi database tidak dijalankan CI.** Konsisten dengan keputusan migrasi manual;
  yang diuji CI adalah bahwa entity cocok dengan skema (`SchemaValidationIT`).
- **MinIO tidak dijalankan CI, dan memang tidak perlu.** Backend hanya **menandatangani** URL
  unggah — perhitungan lokal atas kredensial, tanpa satu pun panggilan jaringan ke penyimpanan
  (API_CONTRACT §17). Yang tidak teruji di mana pun karenanya adalah unggahan sungguhannya:
  ia dibuktikan lewat pemakaian, dengan mengambil foto dari aplikasi terhadap stack yang menyala.
