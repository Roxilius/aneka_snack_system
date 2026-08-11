package com.anekasnack.auth.security;

import com.anekasnack.auth.model.LoginRequest.Platform;

import java.util.Map;
import java.util.Set;

/**
 * Platform mana yang boleh dipakai tiap role untuk login (keputusan 11 Agu 2026).
 *
 * <p>Owner dan gudang bekerja di layar lebar: dashboard, tabel padat, panel geser,
 * dialog konsekuensi — semuanya dirancang untuk web dan tidak punya padanan di
 * {@code apps/mobile}, yang cuma memuat dua tab (katalog + sinkron). Sales bekerja
 * di lapangan tanpa sinyal: seluruh alurnya offline-first di atas SQLite + outbox,
 * dan {@code apps/web} sama sekali tidak punya navigasi untuk peran itu.</p>
 *
 * <p>Sebelum aturan ini ada, sales yang login di web berhasil membuat sesi lalu
 * mendarat di {@code /403} — sesi sah, layar kosong, dan tidak ada satu pun pesan
 * yang menjelaskan bahwa ia salah aplikasi. Menolak di titik login memberi sebab
 * yang benar sekali, alih-alih gejala yang membingungkan di halaman berikutnya.</p>
 *
 * <p>Kelas terpisah, bukan rangkaian {@code if} di dalam service: aturannya adalah
 * kebijakan produk yang akan ditanya ulang setiap kali ada role baru, dan bentuk
 * tabel di bawah menjawabnya tanpa perlu membaca alur login.</p>
 */
public final class RolePlatformPolicy {

    /**
     * Ditulis sebagai {@code Set} meski tiap role saat ini hanya punya satu platform:
     * pertanyaan "role X boleh di mana saja?" adalah pertanyaan yang wajar berkembang
     * (mis. owner ingin melihat dashboard dari HP), dan bentuk ini menampungnya tanpa
     * mengubah bentuk data — cukup menambah satu elemen.
     */
    private static final Map<String, Set<Platform>> ALLOWED = Map.of(
            "OWNER", Set.of(Platform.WEB),
            "WAREHOUSE_STAFF", Set.of(Platform.WEB),
            "SALES_STAFF", Set.of(Platform.MOBILE)
    );

    private RolePlatformPolicy() {
    }

    /**
     * Role yang tidak terdaftar ditolak (default deny). Role baru yang ditambahkan
     * lewat seed tanpa menyentuh berkas ini akan gagal login dan segera terlihat,
     * alih-alih diam-diam mendapat akses ke kedua platform.
     *
     * @param roleName nama role dari {@code auth.roles.name}
     * @param platform platform yang dikirim di body login
     * @return true bila kombinasi itu diizinkan
     */
    public static boolean isAllowed(String roleName, Platform platform) {
        if (roleName == null || platform == null) {
            return false;
        }
        return ALLOWED.getOrDefault(roleName, Set.of()).contains(platform);
    }
}
