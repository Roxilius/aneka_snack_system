package com.anekasnack.platform.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.storage.ObjectKeyRule;
import com.anekasnack.common.storage.ObjectStorageSigner;
import com.anekasnack.common.storage.SignedUpload;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.client.FileKind;
import com.anekasnack.platform.client.FileStorageClient;
import com.anekasnack.platform.client.PresignedUpload;
import com.anekasnack.platform.config.StorageProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Izin unggah berkas bukti lapangan (API_CONTRACT §17) — melunasi TECH_DEBT T-13/T-17.
 *
 * <p>Kelas ini memegang KOSAKATA-nya: jenis dokumen, perjalanan, dan bentuk key. Perkakas
 * generiknya ({@code ObjectStorageSigner}, {@code ObjectKeyRule}) datang dari
 * {@code snack-common} dan tidak mengenal satu pun istilah itu.</p>
 *
 * <p><b>Pola key: {@code {jenis}/{tripId}/{YYYY-MM-DD}/{uuid}.{ext}}</b> (keputusan
 * 21 Agu 2026). Tiap segmen punya tugasnya: {@code jenis} memisahkan bukti kunjungan dari
 * bukti transfer tanpa perlu bucket terpisah; {@code tripId} membuat berkas bisa ditelusuri
 * balik ke perjalanan yang melahirkannya <b>dan</b> menjadi bahan pemeriksaan di
 * {@link #validateUrls}; tanggal membuat isi bucket bisa disusuri manusia di konsol tanpa
 * membuka database.</p>
 *
 * <p><b>Satu pengecualian: {@link FileKind#BRANDING} (3 Sep 2026)</b> berbentuk
 * {@code branding/{YYYY-MM-DD}/{uuid}.{ext}} — TANPA segmen trip, sebab logo UMKM tidak
 * lahir dari perjalanan mana pun. Pagar yang hilang bersama segmen itu tidak digantikan
 * apa pun, dan memang tidak perlu: yang dijaga {@code tripId} adalah "bukti milik kunjungan
 * tetangga", sedangkan logo bukan bukti atas apa pun. Yang tetap berlaku penuh adalah dua
 * pagar lain — berada di bucket kita, dan berawalan {@code branding/} — sehingga sebuah
 * logo tak pernah bisa dipakai sebagai bukti FOC, dan sebaliknya.</p>
 *
 * <p><b>Tanggal di key memakai jam SERVER (UTC), bukan {@code createdTz} dokumen.</b> Izin
 * unggah terbit SEBELUM dokumennya ada, jadi zona pembuatannya belum diketahui saat key
 * disusun. Akibatnya foto yang diambil menjelang tengah malam WIB bisa mendarat di folder
 * tanggal sebelumnya — diterima, sebab tanggal di key adalah alat penataan berkas, bukan
 * sumber kebenaran waktu. Yang berlaku tetap {@code capturedAt} dokumen, yang membawa
 * zonanya sendiri.</p>
 *
 * <p><b>Nama berkas asli DIBUANG, diganti UUID v4.</b> Nama dari perangkat bisa memuat
 * spasi, karakter non-ASCII, dan penyusun path ({@code ../}), dan dua sales yang sama-sama
 * mengunggah {@code IMG_0001.jpg} akan saling menimpa bukti. UUID pula yang membuat URL
 * publiknya tidak bisa ditebak — satu-satunya penjaga bucket yang sengaja dibuat
 * public-read (keputusan 21 Agu 2026).</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class FileStorageServiceImpl implements FileStorageClient {

    /**
     * Tipe berkas yang diterima, beserta ekstensi key-nya.
     *
     * <p>Daftar TERTUTUP dan hanya gambar. Bukti lapangan selalu foto; yang lebih menentukan,
     * bucket ini public-read, jadi apa pun yang berhasil mendarat di sana bisa dibuka siapa
     * saja yang memegang URL-nya. HEIC sengaja tidak ikut: kamera aplikasi
     * ({@code services/camera}) menghasilkan JPEG, dan menerima tipe yang tak pernah dikirim
     * hanya memperlebar apa yang boleh masuk.</p>
     */
    private static final Map<String, String> EXTENSION_BY_CONTENT_TYPE = Map.of(
            "image/jpeg", "jpg",
            "image/png", "png");

    /** Bagian key SESUDAH {@code {jenis}/{tripId}/}. */
    private static final Pattern KEY_SUFFIX =
            Pattern.compile("^\\d{4}-\\d{2}-\\d{2}/[0-9a-fA-F-]{36}\\.(jpg|png)$");

    private final ObjectStorageSigner signer;
    private final ObjectKeyRule keyRule;
    private final StorageProperties properties;

    @Override
    public List<PresignedUpload> presign(FileKind kind, UUID tripId, List<String> contentTypes) {
        if (contentTypes == null || contentTypes.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Sebutkan tipe berkas yang akan diunggah");
        }
        String date = LocalDate.now(ZoneOffset.UTC).toString();
        return contentTypes.stream()
                .map(contentType -> issue(kind, tripId, date, contentType))
                .toList();
    }

    private PresignedUpload issue(FileKind kind, UUID tripId, String date, String contentType) {
        String extension = EXTENSION_BY_CONTENT_TYPE.get(contentType);
        if (extension == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Tipe berkas %s tidak didukung; kirim image/jpeg atau image/png"
                            .formatted(contentType));
        }
        String key = "%s%s/%s.%s".formatted(keyPrefix(kind, tripId), date, UUID.randomUUID(), extension);
        SignedUpload upload = signer.signPut(key, contentType, properties.presignTtl());
        log.info("Presigned URL terbit: kind={}, tripId={}, key={}", kind, tripId, key);
        return new PresignedUpload(
                upload.uploadUrl(), keyRule.urlFor(key), key, upload.expiresAt().toString());
    }

    @Override
    public void validateUrls(FileKind kind, UUID tripId, Collection<String> urls) {
        if (urls == null || urls.isEmpty()) {
            return;
        }
        String prefix = keyPrefix(kind, tripId);
        for (String url : urls) {
            if (url == null || !keyRule.matches(url, prefix, KEY_SUFFIX)) {
                log.warn("URL bukti ditolak — kind={} tripId={} url={}", kind, tripId, url);
                throw new BusinessException(ErrorCode.FILE_URL_INVALID);
            }
        }
    }

    /**
     * Awalan key milik satu (jenis, trip).
     *
     * <p>Disusun, bukan diurai. Dengan membandingkan awalan yang dibangun dari nilai yang
     * SUDAH diketahui pemanggil, "bukti milik trip lain" dan "bukti jenis lain" tertolak
     * oleh perbandingan string biasa — tanpa regex yang harus ikut berubah setiap kali
     * {@link FileKind} bertambah.</p>
     */
    private String keyPrefix(FileKind kind, UUID tripId) {
        requireTripConsistency(kind, tripId);
        return kind.tripScoped()
                ? "%s/%s/".formatted(kind.prefix(), tripId)
                : "%s/".formatted(kind.prefix());
    }

    /**
     * {@code tripId} wajib ada untuk jenis ber-trip dan wajib TIDAK ada untuk yang bukan.
     *
     * <p>Arah keduanya sama pentingnya. Yang pertama menahan key berbunyi
     * {@code foc/null/…}, yang akan lolos {@link #validateUrls} bagi siapa pun yang juga
     * mengirim trip kosong. Yang kedua menahan satu jenis punya DUA bentuk key —
     * {@code branding/…} dan {@code branding/{tripId}/…} — sebab pemeriksaan di
     * {@link #validateUrls} menyusun awalan dari satu bentuk saja, dan berkas yang lahir
     * dengan bentuk yang lain akan ditolak belakangan tanpa penjelasan yang masuk akal.
     */
    private void requireTripConsistency(FileKind kind, UUID tripId) {
        if (kind.tripScoped() && tripId == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "tripId wajib diisi untuk berkas jenis %s".formatted(kind));
        }
        if (!kind.tripScoped() && tripId != null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Berkas jenis %s tidak terikat trip; jangan kirim tripId".formatted(kind));
        }
    }
}
