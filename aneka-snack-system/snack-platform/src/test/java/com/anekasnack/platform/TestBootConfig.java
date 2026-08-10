package com.anekasnack.platform;

import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.AutoConfigurationExcludeFilter;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.context.TypeExcludeFilter;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.ComponentScan.Filter;
import org.springframework.context.annotation.FilterType;

/**
 * Jangkar konfigurasi untuk test slice (@WebMvcTest) — modul snack-platform
 * tidak punya kelas @SpringBootApplication sendiri (ada di snack-app).
 * Meniru @SpringBootApplication: @ComponentScan wajib agar controller
 * ditemukan, dan TypeExcludeFilter wajib agar filter slice bisa menyaring
 * bean non-controller (mis. service yang butuh DataSource).
 */
@SpringBootConfiguration
@EnableAutoConfiguration
@ComponentScan(excludeFilters = {
        @Filter(type = FilterType.CUSTOM, classes = TypeExcludeFilter.class),
        @Filter(type = FilterType.CUSTOM, classes = AutoConfigurationExcludeFilter.class)})
public class TestBootConfig {
}
