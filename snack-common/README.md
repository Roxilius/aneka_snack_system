# snack-common

Library teknis bersama ber-versi sendiri — **nol pengetahuan domain**, bisa
dipakai project mana pun (modular monolith Aneka Snack, project lain, atau
microservice hasil pecahan modul).

## Isi (`com.anekasnack.common`)

| Package | Class | Fungsi |
|---|---|---|
| `web` | `ApiResponse`, `PageResponse` | Envelope response universal + wrapper list ber-pagination |
| `web` | `GlobalExceptionHandler` | `@RestControllerAdvice` generik: `BusinessException` → envelope ber-`errors.code`, validasi 400, **param wajib hilang / salah tipe → 400 ber-`errors.fields`**, sort tak valid 400, fallback 500 ber-errorId |
| `exception` | `ErrorCode` (interface) | Kontrak kode error — **katalog konkret milik project pemakai** (enum project `implements` interface ini) |
| `exception` | `CommonErrorCode` | Kode generik internal handler saja (`PERMISSION_DENIED`, `RESOURCE_NOT_FOUND`) |
| `exception` | `BusinessException`, `ResourceNotFoundException` | Exception standar yang dipetakan handler |
| `paging` | `PageResponses` | Jembatan Spring `Page` → `PageResponse` + `params()` kunci cache |
| `redis` | `RedisResilienceGuard` | Circuit breaker + retry akses Redis (fallback milik pemanggil) |
| `idempotency` | `@Idempotent`, `IdempotencyFilter`, `IdempotencyStore` | Filter idempotency `X-Idempotency-Key` (replay 2xx, strict hash 409); media penyimpanan & TTL milik project via implementasi `IdempotencyStore` — daftarkan filter lewat `FilterRegistrationBean` setelah filter chain Security |

## Pakai

```bash
mvn install        # publish versi di pom.xml ke repo lokal (~/.m2)
```

```xml
<dependency>
    <groupId>com.anekasnack</groupId>
    <artifactId>snack-common</artifactId>
    <version>1.2.0</version>
</dependency>
```

Semua dependency Spring/resilience4j di sini `optional` — konsumen membawa
starter-nya sendiri untuk fitur yang dipakainya (mis. `spring-boot-starter-web`
bila memakai `GlobalExceptionHandler`). Modul kontrak pure-Java aman bergantung
ke library ini tanpa kemasukan Spring.

## Aturan isi

Hanya helper teknis **stateless, generik, tanpa kebijakan project**:
tanpa entity/repository, tanpa config kebijakan (SecurityConfig, skema izin,
key cache project). Naikkan versi setiap perubahan (semver); konsumen upgrade
eksplisit lewat pom-nya.
