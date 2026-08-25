package com.anekasnack.common.storage;

import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Aturan URL objek di sebuah bucket — menyusun URL baca, dan memastikan sebuah URL yang
 * datang dari luar benar-benar menunjuk objek di bucket itu dengan bentuk key yang
 * diterbitkan sendiri.
 *
 * <p><b>NOL pengetahuan domain.</b> Yang disebut kelas ini hanya bucket, key, awalan, dan
 * pola — bukan jenis dokumen, bukan perjalanan, bukan pengguna. Yang tahu bahwa awalan
 * sebuah bukti FOC berbunyi {@code foc/<tripId>/} adalah project pemakainya; di sini itu
 * sekadar dua {@code String}.</p>
 *
 * <p><b>Kenapa ini ada di library bersama.</b> MENANDATANGANI izin unggah cukup dilakukan
 * satu runtime — yang meng-host endpoint presign. Tetapi MEMVALIDASI url yang dikirim balik
 * klien dibutuhkan oleh setiap runtime yang menerima dokumen berfoto, dan tanpa itu field
 * bukti hanyalah teks bebas: apa pun yang berbentuk URL akan tersimpan permanen sebagai
 * "bukti", termasuk tautan ke server lain yang isinya bisa berubah kapan saja. Menaruhnya di
 * modul yang meng-host presign membuat kemampuan itu hilang begitu sebuah modul dipecah
 * menjadi service tersendiri.</p>
 *
 * <p><b>Gaya path, bukan subdomain</b> ({@code host/bucket/key}, bukan
 * {@code bucket.host/key}). Gaya subdomain menuntut DNS wildcard, yang di {@code localhost}
 * dan jaringan lokal tidak pernah bisa diselesaikan.</p>
 */
public final class ObjectKeyRule {

    private final String base;

    /**
     * @param publicUrl basis URL BACA, dengan atau tanpa garis miring penutup — keduanya
     *                  wajar ditulis orang di berkas konfigurasi, dan yang berakhiran garis
     *                  miring akan menghasilkan URL ber-{@code //} yang gagal cocok saat
     *                  divalidasi. Gejalanya muncul jauh dari sini, sebagai bukti sah yang
     *                  tiba-tiba ditolak, jadi dinormalkan di sini sekali untuk selamanya.
     * @param bucket    nama bucket
     */
    public ObjectKeyRule(String publicUrl, String bucket) {
        String normal = publicUrl.endsWith("/") ? publicUrl.substring(0, publicUrl.length() - 1) : publicUrl;
        this.base = normal + "/" + bucket;
    }

    /** URL BACA permanen untuk sebuah key. */
    public String urlFor(String key) {
        return base + "/" + key;
    }

    /** Key sebuah URL, bila URL itu memang menunjuk bucket ini. */
    public Optional<String> keyOf(String url) {
        if (url == null || !url.startsWith(base + "/")) {
            return Optional.empty();
        }
        return Optional.of(url.substring(base.length() + 1));
    }

    /**
     * Apakah {@code url} menunjuk objek di bucket ini, key-nya berawalan
     * {@code requiredPrefix}, dan SISA key-nya cocok {@code restPattern}.
     *
     * <p>Awalan dan pola sengaja DIPISAH. Awalan disusun pemanggil dari nilai yang ia
     * sendiri ketahui (mis. jenis dokumen + id perjalanan), sehingga "milik dokumen lain"
     * tertolak oleh perbandingan string biasa — tanpa perlu mengurai kembali potongan yang
     * barusan ia susun sendiri, dan tanpa regex yang harus ikut berubah setiap kali
     * kosakata domainnya bertambah.</p>
     *
     * @param requiredPrefix awalan key, biasanya berakhiran {@code /}
     * @param restPattern    pola untuk bagian key sesudah awalan
     */
    public boolean matches(String url, String requiredPrefix, Pattern restPattern) {
        return keyOf(url)
                .filter(key -> key.startsWith(requiredPrefix))
                .map(key -> restPattern.matcher(key.substring(requiredPrefix.length())).matches())
                .orElse(false);
    }
}
