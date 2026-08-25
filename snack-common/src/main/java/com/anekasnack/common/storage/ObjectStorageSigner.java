package com.anekasnack.common.storage;

import java.time.Duration;

/**
 * Penerbit izin unggah objek — kontrak yang dipegang pemakai, supaya kode yang menyusun key
 * tidak ikut terikat pada SDK penyimpanan tertentu.
 *
 * <p>Sengaja hanya {@code PUT}. Membaca objek TIDAK lewat sini: URL bacanya disusun
 * {@link ObjectKeyRule} dan bersifat permanen, sehingga bisa disimpan di database maupun
 * di cache perangkat tanpa pernah kedaluwarsa.</p>
 */
public interface ObjectStorageSigner {

    /**
     * Terbitkan izin {@code PUT} untuk sebuah key.
     *
     * <p>{@code contentType} IKUT ditandatangani, dan itu bukan formalitas: tanpanya, izin
     * unggah untuk sebuah foto bisa dipakai menaruh berkas jenis apa pun di key yang sama —
     * termasuk di bucket yang sengaja dibuat bisa dibaca umum.</p>
     */
    SignedUpload signPut(String key, String contentType, Duration ttl);
}
