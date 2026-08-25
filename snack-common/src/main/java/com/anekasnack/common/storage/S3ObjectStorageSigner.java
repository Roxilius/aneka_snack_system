package com.anekasnack.common.storage;

import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;

/**
 * {@link ObjectStorageSigner} untuk penyimpanan berprotokol S3 (AWS S3, MinIO, R2).
 *
 * <p><b>Tidak ada satu pun panggilan jaringan di kelas ini.</b> Menandatangani URL adalah
 * perhitungan lokal atas kredensial, jadi penyimpanan yang sedang mati tidak membuat
 * aplikasi gagal boot maupun gagal menerbitkan izin — yang gagal nanti hanyalah unggahan
 * klien, di tempat yang memang bisa mencoba lagi. Karena itu pula kelas ini memakai
 * {@code S3Presigner}, bukan {@code S3Client}: bucket dibuat di luar aplikasi.</p>
 *
 * <p><b>{@code pathStyleAccess} dinyalakan.</b> Gaya bawaan AWS menaruh nama bucket di
 * subdomain ({@code bucket.host}), yang menuntut DNS wildcard — di {@code localhost} dan di
 * jaringan lokal subdomain itu tidak pernah bisa diselesaikan, dan gejalanya berupa gagal
 * MENYAMBUNG, bukan gagal otentikasi, sehingga menyesatkan saat ditelusuri.</p>
 *
 * <p><b>Region tetap diisi walau MinIO tidak mengenal region.</b> Algoritma tanda tangan v4
 * memasukkannya ke dalam hitungan, jadi nilainya harus ada dan harus sama di kedua sisi;
 * {@code us-east-1} dipilih karena itu bawaan MinIO.</p>
 *
 * <p>Menutup {@code S3Presigner} bukan urusan kelas ini — pemakainya yang mengelola daur
 * hidupnya (di aplikasi Spring: sebuah bean).</p>
 */
public class S3ObjectStorageSigner implements ObjectStorageSigner {

    private final S3Presigner presigner;
    private final String bucket;

    /** Untuk pemakai yang sudah punya presigner sendiri (mis. bean Spring). */
    public S3ObjectStorageSigner(S3Presigner presigner, String bucket) {
        this.presigner = presigner;
        this.bucket = bucket;
    }

    /** Membangun presigner sendiri dari endpoint + kredensial. */
    public S3ObjectStorageSigner(String endpoint, String accessKey, String secretKey, String bucket) {
        this(S3Presigner.builder()
                .endpointOverride(URI.create(endpoint))
                .region(Region.US_EAST_1)
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKey, secretKey)))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(true)
                        .build())
                .build(), bucket);
    }

    @Override
    public SignedUpload signPut(String key, String contentType, Duration ttl) {
        PutObjectPresignRequest permintaan = PutObjectPresignRequest.builder()
                .signatureDuration(ttl)
                .putObjectRequest(PutObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .contentType(contentType)
                        .build())
                .build();

        return new SignedUpload(
                presigner.presignPutObject(permintaan).url().toString(),
                Instant.now().plus(ttl));
    }
}
