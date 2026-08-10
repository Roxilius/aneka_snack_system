package com.anekasnack.architecture;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

/**
 * Penjaga otomatis aturan modular monolith (PDD §2.4.2, PRD §13.A.3 / R-14):
 * akses lintas domain HANYA boleh lewat package {@code ..<domain>.client..};
 * controller/service/repository/entity milik domain lain terlarang.
 *
 * <p>Batas utama sudah ditegakkan compiler (modul impl tidak ada di classpath
 * modul lain). Test ini lapis pertahanan kedua — menangkap pelanggaran yang
 * lolos compiler, mis. bila dependency antar modul impl tak sengaja
 * ditambahkan ke pom.</p>
 */
class ArchitectureTest {

    private static final String[] DOMAINS = {
            "platform", "auth", "master", "stock", "trip",
            "notification", "sales", "reporting"
    };

    private static final JavaClasses CLASSES = new ClassFileImporter()
            .withImportOption(new ImportOption.DoNotIncludeTests())
            .importPackages("com.anekasnack");

    @Test
    void aksesLintasDomainHanyaLewatInterfaceClient() {
        for (String from : DOMAINS) {
            for (String to : DOMAINS) {
                if (from.equals(to)) {
                    continue;
                }
                noClasses()
                        .that().resideInAPackage("com.anekasnack." + from + "..")
                        .should().dependOnClassesThat().resideInAnyPackage(
                                "com.anekasnack." + to + ".controller..",
                                "com.anekasnack." + to + ".service..",
                                "com.anekasnack." + to + ".repository..",
                                "com.anekasnack." + to + ".entity..")
                        .because("akses domain '" + from + "' → '" + to
                                + "' wajib lewat com.anekasnack." + to + ".client (PDD §2.4.2)")
                        .allowEmptyShould(true)   // skeleton: package masih kosong
                        .check(CLASSES);
            }
        }
    }

    @Test
    void snackCommonTidakBolehTahuDomain() {
        // snack-common = library generik lintas project (keputusan 17 Jul 2026):
        // nol pengetahuan domain, agar bisa dipakai project lain / dibawa saat
        // modul dipecah jadi microservice. Katalog ErrorCode project justru
        // bergantung ke common (interface), bukan sebaliknya.
        for (String domain : DOMAINS) {
            noClasses()
                    .that().resideInAPackage("com.anekasnack.common..")
                    .should().dependOnClassesThat()
                    .resideInAPackage("com.anekasnack." + domain + "..")
                    .because("snack-common harus generik — dilarang bergantung ke domain '"
                            + domain + "'")
                    .allowEmptyShould(true)
                    .check(CLASSES);
        }
    }

    @Test
    void modulClientTidakBolehBergantungFramework() {
        // Kontrak -client harus pure Java (interface + record) agar tidak
        // menyeret Spring/JPA ke classpath pemanggil (PDD §2.4.1).
        noClasses()
                .that().resideInAPackage("com.anekasnack..client..")
                .should().dependOnClassesThat().resideInAnyPackage(
                        "org.springframework..", "jakarta.persistence..")
                .allowEmptyShould(true)
                .check(CLASSES);
    }
}
