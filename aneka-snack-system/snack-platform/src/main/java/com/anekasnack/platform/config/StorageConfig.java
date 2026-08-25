package com.anekasnack.platform.config;

import com.anekasnack.common.storage.ObjectKeyRule;
import com.anekasnack.common.storage.ObjectStorageSigner;
import com.anekasnack.common.storage.S3ObjectStorageSigner;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Merakit penyimpanan berkas (API_CONTRACT §17) dari {@code app.storage.*}.
 *
 * <p>Keduanya berasal dari {@code snack-common} dan NOL pengetahuan domain — yang tahu
 * bahwa sebuah key berbunyi {@code foc/<tripId>/…} adalah {@code FileStorageServiceImpl}
 * di modul ini. Pemisahan itu bukan kerapian belaka: {@link ObjectKeyRule} adalah bagian
 * yang dibutuhkan SETIAP runtime yang menerima dokumen berfoto, sedangkan
 * {@link ObjectStorageSigner} hanya oleh runtime yang meng-host {@code POST /files/presign}.
 * Bila kelak sebuah modul dipecah menjadi service tersendiri, ia membawa yang pertama
 * lewat dependensi library dan tidak perlu memanggil siapa pun untuk memvalidasi bukti.</p>
 */
@Configuration
@EnableConfigurationProperties(StorageProperties.class)
public class StorageConfig {

    @Bean
    ObjectStorageSigner objectStorageSigner(StorageProperties properties) {
        return new S3ObjectStorageSigner(
                properties.endpoint(), properties.accessKey(), properties.secretKey(), properties.bucket());
    }

    @Bean
    ObjectKeyRule objectKeyRule(StorageProperties properties) {
        return new ObjectKeyRule(properties.publicUrl(), properties.bucket());
    }
}
