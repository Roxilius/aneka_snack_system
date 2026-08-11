package com.anekasnack.reporting;

import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.AutoConfigurationExcludeFilter;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.context.TypeExcludeFilter;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.ComponentScan.Filter;
import org.springframework.context.annotation.FilterType;

/**
 * Jangkar konfigurasi untuk test slice (@WebMvcTest) — modul snack-reporting tidak punya
 * kelas @SpringBootApplication sendiri (ada di snack-app).
 *
 * <p>Meniru @SpringBootApplication: <b>@ComponentScan WAJIB</b> agar controller
 * ditemukan — tanpanya seluruh endpoint membalas 404 padahal pemetaannya benar, dan
 * penyebabnya tidak terlihat di pesan kegagalan mana pun. TypeExcludeFilter wajib agar
 * filter slice tetap bisa menyaring bean non-controller. Pola persis snack-sales.</p>
 */
@SpringBootConfiguration
@EnableAutoConfiguration
@ComponentScan(excludeFilters = {
        @Filter(type = FilterType.CUSTOM, classes = TypeExcludeFilter.class),
        @Filter(type = FilterType.CUSTOM, classes = AutoConfigurationExcludeFilter.class)})
public class TestBootConfig {
}
