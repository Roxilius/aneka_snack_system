package com.anekasnack;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Titik masuk tunggal modular monolith (PDD §2.4.1).
 *
 * <p>Berada di package induk {@code com.anekasnack} sehingga component scan,
 * entity scan, dan repository scan menjangkau seluruh modul domain
 * ({@code com.anekasnack.sales.*}, {@code com.anekasnack.stock.*}, dst.)
 * tanpa {@code @ComponentScan}/{@code @EntityScan} tambahan.</p>
 */
@SpringBootApplication
public class AnekaSnackApplication {

    public static void main(String[] args) {
        SpringApplication.run(AnekaSnackApplication.class, args);
    }
}
