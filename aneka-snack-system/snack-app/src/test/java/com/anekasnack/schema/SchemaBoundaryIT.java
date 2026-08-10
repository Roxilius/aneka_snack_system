package com.anekasnack.schema;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Penjaga batas modul <b>di lapisan database</b> — pelengkap
 * {@code ArchitectureTest} yang menjaganya di lapisan Java.
 *
 * <p>Keputusan 8 Agu 2026: setiap modul memiliki schema-nya sendiri dan
 * <b>FK lintas schema DILARANG</b>. Relasi ke tabel modul lain disimpan
 * sebagai UUID polos tanpa constraint; integritasnya dijaga service lewat
 * interface {@code -client}.</p>
 *
 * <p>Alasan aturannya perlu DITEGAKKAN, bukan sekadar ditulis: nama schema
 * saja tidak memutus kopling — PostgreSQL dengan senang hati membuat FK
 * lintas schema, dan satu {@code REFERENCES} yang tak sengaja lolos akan
 * diam-diam mengunci dua modul kembali menjadi satu deployment. Kegagalan
 * seperti itu tidak terlihat di code review DDL sepanjang 900 baris; ia
 * hanya terlihat kalau ditanyakan langsung ke katalog PostgreSQL.</p>
 *
 * <p>Membaca {@code pg_constraint} pada skema hasil migrasi ASLI (V001+V002),
 * bukan mem-parse berkas SQL: yang ingin dibuktikan adalah keadaan database
 * yang benar-benar terbentuk, termasuk bila kelak ada migrasi lanjutan yang
 * menambahkan constraint.</p>
 */
@SpringBootTest(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.jpa.properties.hibernate.jdbc.time_zone=UTC"
})
class SchemaBoundaryIT {

    /** Schema milik modul; tabel di luar ini berarti ada yang lupa dipetakan. */
    private static final List<String> MODULE_SCHEMAS = List.of(
            "auth", "platform", "master", "stock",
            "trip", "sales", "notification", "reporting");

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

    @Autowired
    private EntityManager em;

    @Test
    @SuppressWarnings("unchecked")
    void tidakAdaForeignKeyYangMelintasiSchemaModul() {
        List<Object[]> rows = em.createNativeQuery("""
                select tn.nspname || '.' || t.relname || ' -> ' || fn.nspname || '.' || f.relname,
                       c.conname
                from pg_constraint c
                join pg_class t      on t.oid = c.conrelid
                join pg_namespace tn on tn.oid = t.relnamespace
                join pg_class f      on f.oid = c.confrelid
                join pg_namespace fn on fn.oid = f.relnamespace
                where c.contype = 'f' and tn.nspname <> fn.nspname
                order by 1
                """).getResultList();

        assertThat(rows)
                .as("FK lintas schema mengunci dua modul jadi satu deployment. "
                        + "Simpan relasinya sebagai UUID polos dan jaga integritasnya di service "
                        + "lewat interface -client (lihat CategoryServiceImpl.delete sebagai pola).")
                .isEmpty();
    }

    @Test
    @SuppressWarnings("unchecked")
    void setiapTabelTinggalDiSchemaModul() {
        List<Object[]> stray = em.createNativeQuery("""
                select table_schema, table_name
                from information_schema.tables
                where table_type = 'BASE TABLE'
                  and table_schema not in ('pg_catalog', 'information_schema')
                  and table_schema not in (:schemas)
                """.replace(":schemas",
                MODULE_SCHEMAS.stream().map(s -> "'" + s + "'").reduce((a, b) -> a + ", " + b).orElseThrow()))
                .getResultList();

        assertThat(stray)
                .as("Tabel di luar schema modul — termasuk sisa di `public`. "
                        + "Setiap tabel harus dimiliki tepat satu modul.")
                .isEmpty();
    }

    @Test
    @SuppressWarnings("unchecked")
    void seluruhSchemaModulTerpakai() {
        List<Object[]> counts = em.createNativeQuery("""
                select table_schema, count(*)
                from information_schema.tables
                where table_type = 'BASE TABLE'
                group by table_schema
                """).getResultList();

        List<String> filled = counts.stream().map(r -> (String) r[0]).toList();
        assertThat(filled)
                .as("Schema modul yang kosong berarti pemetaan tabelnya terlewat")
                .containsAll(MODULE_SCHEMAS);
    }
}
