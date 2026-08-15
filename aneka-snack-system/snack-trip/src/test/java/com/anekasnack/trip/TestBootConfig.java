package com.anekasnack.trip;

import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.AutoConfigurationExcludeFilter;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.context.TypeExcludeFilter;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.ComponentScan.Filter;
import org.springframework.context.annotation.FilterType;

/**
 * Jangkar konfigurasi test slice (@WebMvcTest) — modul snack-trip tak punya kelas
 * @SpringBootApplication sendiri (ada di snack-app). Meniru @SpringBootApplication:
 * @ComponentScan agar controller ditemukan, dan TypeExcludeFilter agar filter slice
 * menyaring bean non-controller (mis. service yang butuh repository/Redis).
 *
 * <p>Salinan pola yang sama dengan {@code snack-stock} dan {@code snack-master}; tanpa
 * kelas ini, seluruh slice test modul ini gagal dengan "Unable to find a
 * @SpringBootConfiguration".</p>
 */
@SpringBootConfiguration
@EnableAutoConfiguration
@ComponentScan(excludeFilters = {
        @Filter(type = FilterType.CUSTOM, classes = TypeExcludeFilter.class),
        @Filter(type = FilterType.CUSTOM, classes = AutoConfigurationExcludeFilter.class)})
public class TestBootConfig {
}
