package com.anekasnack.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Mengaktifkan {@code @Scheduled} untuk seluruh modul — kebijakan runtime,
 * jadi rumahnya di modul perakit: modul domain cukup menulis {@code @Scheduled}
 * pada job miliknya tanpa memutuskan apakah penjadwalan hidup.
 *
 * <p>Menonaktifkan penjadwalan (mis. saat menjalankan beberapa instance dan
 * job hanya boleh jalan di satu node) cukup dilakukan di sini.</p>
 */
@Configuration
@EnableScheduling
public class SchedulingConfig {
}
