package com.anekasnack.platform;

import com.anekasnack.platform.controller.SyncController;
import com.anekasnack.platform.service.impl.SyncServiceImpl;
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
 *
 * <p><b>Perakit {@code /sync/pull} DIKECUALIKAN dari pemindaian</b> (15 Agu 2026). Ia
 * satu-satunya bean modul ini yang bergantung pada interface {@code -client} milik domain
 * LAIN (master/trip/sales), dan IMPLEMENTASI keenamnya hidup di modul impl yang memang
 * tidak ada di classpath test modul ini — batas modular yang justru dijaga
 * {@code ArchitectureTest}. Tanpa pengecualian ini, {@code PostgresIT} gagal
 * menghidupkan context karena bean yang mustahil ada di sana, dan yang tampak rusak
 * adalah penomoran dokumen — bukan sinkronisasi. Rakitannya diuji lewat pemakaian
 * terhadap aplikasi utuh ({@code snack-app}), sesuai keputusan 13 Agu 2026.</p>
 */
@SpringBootConfiguration
@EnableAutoConfiguration
@ComponentScan(excludeFilters = {
        @Filter(type = FilterType.CUSTOM, classes = TypeExcludeFilter.class),
        @Filter(type = FilterType.CUSTOM, classes = AutoConfigurationExcludeFilter.class),
        @Filter(type = FilterType.ASSIGNABLE_TYPE,
                classes = {SyncController.class, SyncServiceImpl.class})})
public class TestBootConfig {
}
