package com.anekasnack.platform.testsupport;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

/**
 * Basis integration test dengan PostgreSQL nyata — dipakai modul platform
 * sendiri DAN modul lain lewat test-jar snack-platform (dedup 18 Jul 2026;
 * dulu kembar per modul). {@code SELECT FOR UPDATE}, constraint UNIQUE, dan
 * bug binding parameter (mis. {@code lower(bytea)}) tidak bisa dibuktikan
 * dengan DB in-memory.
 *
 * <p>Skema DAN seed di-load dari migrasi ASLI — SELURUH berkas di
 * {@code db-migration/}, bukan daftar nama yang ditulis di sini. Sejak migrasi
 * dipecah per schema (init + seed), daftar eksplisit berarti tiga berkas test
 * yang harus diingat setiap kali ada migrasi baru — dan yang lupa tidak
 * menghasilkan error, hanya tabel yang diam-diam hilang.</p>
 *
 * <p>initdb menjalankan seluruh {@code *.sql} di direktori tujuan berurutan
 * ABJAD, dan penomoran {@code V001..V016} memang dirancang untuk itu: prasyarat
 * global dulu, lalu tiap schema (init lalu seed) menurut ketergantungan seed.
 * Berkas non-SQL di folder yang sama (mis. {@code configfile.conf}) diabaikan.</p>
 *
 * <p>Hasilnya: 3 user, 74 role_permissions, 3 produk, 5 outlet, 2 price code,
 * 2 rute (satu berisi 5 outlet & dipakai trip, satu kosong & bebas trip),
 * serta invoice & kunjungan contoh — test query cukup membaca seed tanpa
 * fixture, dan {@code ddl-auto=validate} sekaligus membuktikan entity cocok
 * dengan skema produksi.</p>
 *
 * <p>Container singleton per JVM modul (start manual di static block, bukan
 * {@code @Container}): satu container dipakai bersama semua IT sehingga
 * suite tidak membayar ~30 detik startup per kelas. Ryuk yang
 * menghentikannya. Butuh Docker berjalan.</p>
 */
@SpringBootTest(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.jpa.properties.hibernate.jdbc.time_zone=UTC"
})
public abstract class PostgresIT {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16")
            .withDatabaseName("aneka_snack")
            // SELURUH folder, bukan berkas per berkas: penomoran V001..V016 yang
            // menentukan urutan, dan migrasi baru otomatis ikut ter-load.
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
}
