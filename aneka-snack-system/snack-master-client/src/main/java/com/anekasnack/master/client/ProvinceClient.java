package com.anekasnack.master.client;

import java.util.List;

/**
 * Kontrak baca provinsi untuk modul lain — bahan {@code GET /sync/pull} (§15.1),
 * ditambahkan 2 Sep 2026 bersama pendaftaran outlet dari lapangan (UC-S-05).
 *
 * <p><b>Kenapa provinsi perlu sampai ke perangkat sama sekali.</b> {@code province_id}
 * NOT NULL di {@code master.outlets} maupun di cache SQLite mobile, sedangkan form outlet
 * baru dipakai justru di daerah tanpa jaringan. Tanpa daftar ini di perangkat, satu-satunya
 * isian yang tak bisa ditebak sales adalah isian yang membuat seluruh formnya tak bisa
 * dikirim — dan pendaftaran offline yang menjadi alasan fitur itu ada jadi mustahil.</p>
 *
 * <p><b>Tanpa paginasi, dan itu memang bentuk yang benar di sini.</b> Provinsi Indonesia
 * ada 38 dan bertambah dalam hitungan dekade; muatan sinkron yang membawa seluruhnya lebih
 * kecil daripada satu foto bukti. Yang dibawa hanya id dan nama — kode provinsi tak dipakai
 * layar mana pun di mobile.</p>
 *
 * <p>Interface TERSENDIRI, bukan menumpang {@link OutletClient}: provinsi adalah data
 * referensi yang berdiri sendiri, dan menaruhnya di kontrak outlet membuat modul yang hanya
 * butuh daftar provinsi ikut memikul seluruh kontrak outlet.</p>
 */
public interface ProvinceClient {

    /**
     * Seluruh provinsi AKTIF, terurut nama.
     *
     * <p>Provinsi nonaktif sengaja tidak ikut: ia tidak boleh lagi dipilih pada outlet baru,
     * dan yang menampilkan nama provinsi outlet LAMA adalah {@code provinceName} yang sudah
     * ikut di setiap {@code OutletItem} — bukan daftar ini.</p>
     */
    List<ProvinceClientResponse> listActiveProvinces();
}
