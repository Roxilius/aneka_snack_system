package com.anekasnack.platform.client;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Kontrak penyimpanan berkas bukti lapangan (API_CONTRACT §17) — melunasi TECH_DEBT
 * T-13/T-17. Implementasinya di {@code snack-platform}; modul domain memakainya lewat
 * kontrak ini, tidak pernah menyentuh SDK penyimpanan sendiri.
 *
 * <p><b>Backend tidak pernah menyentuh isi berkas.</b> Ia hanya menerbitkan izin unggah
 * ({@link #presign}) lalu MEMERIKSA bahwa URL yang dikirim balik klien memang berasal dari
 * izin yang ia terbitkan sendiri ({@link #validateUrls}). Berkasnya mengalir langsung dari
 * perangkat ke penyimpanan. Konsekuensi yang disengaja: penyimpanan yang mati tidak
 * menjatuhkan aplikasi, dan foto sebesar apa pun tidak pernah melewati memori server.</p>
 *
 * <p><b>Kenapa validasi URL ada di sini dan bukan di masing-masing modul.</b> Tanpa
 * pemeriksaan, {@code photoUrls} adalah teks bebas: klien mana pun bisa menyimpan tautan
 * ke server lain sebagai "bukti", dan yang tersimpan permanen di kolom bukti adalah
 * alamat yang tidak pernah bisa dipertanggungjawabkan. Aturannya sama untuk kelima jenis
 * dokumen, jadi menyalinnya lima kali berarti lima tempat yang bisa menyimpang.</p>
 */
public interface FileStorageClient {

    /**
     * Terbitkan izin unggah, satu per berkas.
     *
     * <p>{@code tripId} IKUT DI KEY dan bukan sekadar penataan folder: {@link #validateUrls}
     * mencocokkannya dengan trip dokumen yang mengirim URL itu, sehingga bukti milik trip
     * lain tidak bisa ditempelkan ke dokumen ini. Ia juga membuat berkas bisa ditelusuri
     * balik ke perjalanan yang melahirkannya tanpa membuka database.</p>
     *
     * @param kind         jenis berkas — menentukan awalan key
     * @param tripId       trip tempat berkas ini lahir; seluruh bukti lapangan punya satu.
     *                     {@code null} HANYA untuk jenis yang {@link FileKind#tripScoped()}
     *                     bernilai false ({@code BRANDING}); mengirimnya terbalik ditolak
     *                     {@code VALIDATION_FAILED}, sebab satu jenis yang punya dua bentuk
     *                     key akan menerbitkan berkas yang ditolak validasinya sendiri
     * @param contentTypes tipe berkas per berkas, mis. {@code image/jpeg}. Jumlah elemennya
     *                     menentukan berapa izin yang diterbitkan.
     * @throws RuntimeException {@code VALIDATION_FAILED} bila tipe berkasnya tidak diterima
     *                          atau daftarnya kosong (tipenya tidak disebut di tanda tangan
     *                          agar kontrak ini tetap pure Java)
     */
    List<PresignedUpload> presign(FileKind kind, UUID tripId, List<String> contentTypes);

    /**
     * Pastikan setiap URL benar-benar hasil {@link #presign} milik trip ini.
     *
     * <p>Memeriksa tiga hal sekaligus — berada di bucket kita, bentuk key-nya sesuai pola
     * yang diterbitkan, dan segmen trip di dalamnya cocok. Ketiganya harus lolos; yang
     * ketiga itulah yang membedakan pemeriksaan ini dari sekadar "URL-nya milik kita".</p>
     *
     * <p>Koleksi kosong atau {@code null} adalah SAH dan tidak melakukan apa-apa —
     * "wajib ada foto" adalah aturan dokumen masing-masing (mis. FOC berisi barang,
     * transfer &gt; 0), bukan aturan penyimpanan.</p>
     *
     * @throws RuntimeException {@code FILE_URL_INVALID} pada URL pertama yang tidak lolos
     */
    void validateUrls(FileKind kind, UUID tripId, Collection<String> urls);
}
