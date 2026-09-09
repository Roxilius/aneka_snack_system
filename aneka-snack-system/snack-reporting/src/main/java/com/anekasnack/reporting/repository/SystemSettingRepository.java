package com.anekasnack.reporting.repository;

import com.anekasnack.reporting.entity.SystemSetting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Akses {@code reporting.system_settings} (UC-O-25). */
public interface SystemSettingRepository extends JpaRepository<SystemSetting, UUID> {

    Optional<SystemSetting> findByKey(String key);

    /** Jalur bulk: satu query untuk seluruh kunci yang dikirim, bukan N pencarian. */
    List<SystemSetting> findByKeyIn(Collection<String> keys);

    /**
     * Urutan kategori ditetapkan SERVER, bukan diserahkan ke klien.
     *
     * <p>Alasan yang sama dengan daftar peringkat {@code owner/performance}: layar web
     * dan layar mana pun yang menyusul harus memajang grup dalam urutan yang sama, dan
     * urutan yang dirakit di klien bisa berbeda antar klien tanpa satu pun terlihat salah.
     */
    @Query("""
            SELECT s FROM SystemSetting s
            ORDER BY CASE s.category
                        WHEN 'UMKM_INFO' THEN 0
                        WHEN 'DEFAULT_VALUES' THEN 1
                        WHEN 'OPERATIONAL' THEN 2
                        ELSE 3
                     END,
                     s.key
            """)
    List<SystemSetting> findAllOrdered();
}
