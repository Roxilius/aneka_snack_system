package com.anekasnack.schema;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

/**
 * Penjaga kecocokan SELURUH entity JPA dengan skema produksi. snack-app
 * merakit semua modul, sehingga @SpringBootTest mem-boot aplikasi lengkap
 * dengan {@code ddl-auto=validate} terhadap PostgreSQL nyata ber-migrasi asli
 * V001+V002 — Hibernate menolak boot bila ada satu entity (auth, master,
 * stock, trip, sales, reporting, notification, platform) yang kolom/tipe/
 * tabelnya tidak cocok dengan skema.
 *
 * <p>Satu boot memvalidasi semua modul sekaligus, termasuk entity modul yang
 * BELUM punya controller/service (stock, trip, sales, reporting, notification)
 * — tanpa IT terpisah per modul; entity baru otomatis ikut tervalidasi.</p>
 *
 * <p>Container sendiri (bukan PostgresIT bersama snack-platform): menarik
 * test-jar itu membawa TestBootConfig-nya ikut ter-scan AnekaSnackApplication
 * → BeanDefinitionOverrideException repository ganda. Redis tidak dijalankan:
 * koneksi Lettuce lazy, konteks tetap load tanpa server Redis. Butuh Docker.</p>
 */
@SpringBootTest(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.jpa.properties.hibernate.jdbc.time_zone=UTC"
})
class SchemaValidationIT {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16")
            .withDatabaseName("aneka_snack")
            // SELURUH folder db-migration, bukan berkas per berkas: penomoran
            // V001..V016 yang menentukan urutan, dan migrasi baru otomatis ikut
            // ter-load tanpa harus diingat di berkas test ini.
            .withCopyFileToContainer(
                    MountableFile.forHostPath("../../db-migration"),
                    "/docker-entrypoint-initdb.d/");

    static {
        POSTGRES.start();
    }

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void seluruhEntityCocokDenganSkemaProduksi() {
        // Sukses = ApplicationContext lengkap ter-load dengan ddl-auto=validate.
        // Ketidakcocokan entity ↔ skema membuat boot gagal sebelum sampai sini.
    }
}
