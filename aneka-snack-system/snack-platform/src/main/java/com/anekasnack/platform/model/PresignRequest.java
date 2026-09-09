package com.anekasnack.platform.model;

import com.anekasnack.platform.client.FileKind;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

/**
 * Permintaan izin unggah {@code POST /files/presign} (API_CONTRACT §17.1).
 *
 * @param kind         jenis berkas — menentukan awalan key dan, kelak, dokumen mana yang
 *                     boleh memakai URL hasilnya
 * @param tripId       trip tempat berkas ini lahir. WAJIB untuk seluruh bukti lapangan, walau
 *                     berkasnya belum tentu jadi dokumen: ia ikut ke dalam key dan menjadi
 *                     bahan pemeriksaan saat URL-nya dikirim balik, jadi izin yang terbit
 *                     tanpa trip adalah izin yang tak pernah bisa dipertanggungjawabkan.
 *                     <p><b>Wajib KOSONG untuk {@code BRANDING}</b> (logo UMKM, §18) — ia
 *                     tidak lahir dari perjalanan mana pun. Kewajiban itu ditegakkan
 *                     {@code FileStorageServiceImpl}, bukan {@code @NotNull} di sini:
 *                     aturannya bergantung pada {@code kind}, dan bean validation hanya bisa
 *                     menyatakannya lewat constraint tingkat-kelas yang pesannya tak bisa
 *                     menyebut jenis mana yang sedang dipermasalahkan. Menaruhnya di service
 *                     sekaligus membuat satu aturan melayani {@code presign} DAN
 *                     {@code validateUrls}.
 * @param contentTypes satu entri per berkas. Batas 10 bukan angka teknis melainkan pagar
 *                     kewajaran — satu dokumen bukti lapangan tak pernah membawa foto sebanyak
 *                     itu, dan tanpa batas satu permintaan bisa menerbitkan ribuan izin
 *                     sekaligus.
 */
public record PresignRequest(
        @NotNull FileKind kind,
        UUID tripId,
        @NotEmpty @Size(max = 10) List<@NotNull String> contentTypes
) {
}
