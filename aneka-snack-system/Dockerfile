# Build & runtime snack-app (modul perakit Maven multi-module).
# Context build = folder aneka-snack-system/ (root reactor Maven).
#
# Multi-stage: stage build memakai JDK 21 sesuai target proyek (PDD §2.4.1)
# — bukan JDK yang kebetulan terpasang di mesin developer — sehingga hasilnya
# sama di mana pun. Stage akhir hanya JRE, tanpa Maven & source.

# ---------- Stage 1: build ----------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build

# Salin seluruh pom dulu agar layer dependency ter-cache: selama pom tidak
# berubah, `mvn package` berikutnya tidak mengunduh ulang dependency meski
# source berubah.
COPY pom.xml .
COPY snack-platform-client/pom.xml     snack-platform-client/
COPY snack-platform/pom.xml            snack-platform/
COPY snack-auth-client/pom.xml         snack-auth-client/
COPY snack-auth/pom.xml                snack-auth/
COPY snack-master-client/pom.xml       snack-master-client/
COPY snack-master/pom.xml              snack-master/
COPY snack-stock-client/pom.xml        snack-stock-client/
COPY snack-stock/pom.xml               snack-stock/
COPY snack-trip-client/pom.xml         snack-trip-client/
COPY snack-trip/pom.xml                snack-trip/
COPY snack-notification-client/pom.xml snack-notification-client/
COPY snack-notification/pom.xml        snack-notification/
COPY snack-sales-client/pom.xml        snack-sales-client/
COPY snack-sales/pom.xml               snack-sales/
COPY snack-reporting/pom.xml           snack-reporting/
COPY snack-app/pom.xml                 snack-app/
RUN mvn -B -q dependency:go-offline -DskipTests

COPY . .
# Test di-skip di image: test platform butuh Docker (Testcontainers) dan
# tidak bisa jalan di dalam build container ini. Jalankan `mvn clean test`
# di host sebagai gerbang kualitas.
RUN mvn -B -q clean package -pl snack-app -am -DskipTests

# ---------- Stage 2: runtime ----------
FROM eclipse-temurin:21-jre AS runtime
WORKDIR /app

# Zona JVM WAJIB UTC. Seluruh field waktu entity bertipe LocalDateTime (jam dinding
# tanpa zona) sementara kolomnya menyimpan UTC (DB_SCHEMA §1), dan Hibernate
# menerjemahkan keduanya lewat zona default JVM — di zona lain SETIAP timestamp
# bergeser sebesar offsetnya, pada baca maupun tulis, tanpa memunculkan error apa pun.
# UtcTimeZoneVerifier menolak boot bila baris ini hilang, jadi kesalahannya berhenti
# sebagai kegagalan yang terlihat alih-alih angka yang salah di layar.
ENV TZ=UTC

# Jangan jalan sebagai root: bila proses ter-exploit, dampaknya terbatas.
RUN groupadd --system snack && useradd --system --gid snack snack

COPY --from=build /build/snack-app/target/snack-app-*.jar app.jar
RUN chown snack:snack app.jar
USER snack

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
