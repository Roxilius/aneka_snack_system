package com.anekasnack.reporting.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

/**
 * Sumber waktu untuk perhitungan periode dashboard.
 *
 * <p>Ada supaya batas periode bisa DIUJI: {@code LocalDate.now()} yang dipanggil langsung
 * membuat test "hari ini" berperilaku beda tergantung kapan dan di mesin mana ia
 * dijalankan — dan justru batas tengah malam serta pergantian bulan yang paling mungkin
 * salah di sini.</p>
 *
 * <p>{@code systemUTC}, bukan {@code systemDefaultZone()}: seluruh perhitungan zona
 * dilakukan eksplisit di {@code DashboardPeriodRange}, dan clock yang membawa zona server
 * akan diam-diam menggeser hasilnya di mesin dengan setelan berbeda.</p>
 *
 * <p>{@link ConditionalOnMissingBean} agar kelak, saat ada modul lain yang juga butuh
 * waktu yang bisa dipalsukan, definisi bersama yang menang tanpa perlu menghapus yang di
 * sini lebih dulu.</p>
 */
@Configuration
public class ClockConfig {

    @Bean
    @ConditionalOnMissingBean
    public Clock clock() {
        return Clock.systemUTC();
    }
}
