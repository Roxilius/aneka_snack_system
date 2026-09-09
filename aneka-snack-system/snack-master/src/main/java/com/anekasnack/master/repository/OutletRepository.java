package com.anekasnack.master.repository;

import com.anekasnack.master.entity.Outlet;
import com.anekasnack.master.entity.OutletStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** @SQLRestriction pada Outlet otomatis menyaring baris ter-soft-delete. */
public interface OutletRepository extends JpaRepository<Outlet, UUID> {

    boolean existsByCode(String code);

    /** Guard hapus price code (§4.6): yang masih dipakai outlet ditolak, bukan diputus. */
    boolean existsByPriceCodeId(UUID priceCodeId);

    /**
     * Jumlah outlet per price code — SATU query untuk seluruh halaman daftar price code.
     * Angka agregat memang selalu dari backend (conventions.md §1); menghitungnya di
     * layar mustahil benar karena daftar outlet tidak pernah ikut dikirim ke sana.
     */
    @Query("""
            select new com.anekasnack.master.repository.IdCount(o.priceCode.id, count(o))
            from Outlet o
            where o.priceCode.id in :priceCodeIds
            group by o.priceCode.id
            """)
    List<IdCount> countByPriceCodeIds(@Param("priceCodeIds") Collection<UUID> priceCodeIds);

    /**
     * List berfilter (API_CONTRACT §4.5) — filter selaras index
     * idx_outlets_status / idx_outlets_city_province.
     *
     * <p>{@code namePattern} sudah lowercase (pattern siap pakai {@code %...%})
     * dari service: parameter String null di dalam {@code lower(?)} membuat
     * PostgreSQL gagal meng-infer tipe ("function lower(bytea) does not exist");
     * lewat {@code like} tipe ter-infer dari kolom. {@code provinceId} tidak kena
     * masalah itu — sejak V001 ia FK, bukan teks yang perlu di-lower.</p>
     *
     * <p>{@code join fetch o.province} agar provinceName terisi tanpa N+1;
     * countQuery terpisah tanpa fetch agar penghitungan tidak meng-hydrate entity
     * (pola yang sama dengan ProductRepository.search).</p>
     *
     * <p>{@code LEFT join fetch o.priceCode} — bukan inner: price code boleh kosong
     * (§4.6), dan inner join akan MENGHILANGKAN setiap outlet yang memakai harga dasar
     * dari daftar. Kesalahan itu tampak sebagai "outlet hilang", bukan sebagai error.</p>
     */
    @Query(value = """
            select o from Outlet o
            join fetch o.province p
            left join fetch o.priceCode
            where (:status is null or o.status = :status)
              and (:namePattern is null or lower(o.name) like :namePattern)
              and (:provinceId is null or p.id = :provinceId)
            """,
            countQuery = """
            select count(o) from Outlet o
            where (:status is null or o.status = :status)
              and (:namePattern is null or lower(o.name) like :namePattern)
              and (:provinceId is null or o.province.id = :provinceId)
            """)
    Page<Outlet> search(@Param("status") OutletStatus status,
                        @Param("namePattern") String namePattern,
                        @Param("provinceId") UUID provinceId,
                        Pageable pageable);

    /**
     * Apakah primary key ini sudah terpakai — TERMASUK oleh baris yang sudah di-soft-delete.
     *
     * <p>Native, dan itu satu-satunya sebabnya: {@code @SQLRestriction("deleted_at IS NULL")}
     * membuat setiap query JPQL — {@code existsById} sekalipun — buta terhadap outlet
     * terhapus, padahal barisnya masih memegang PK itu. Dipakai jalur id-dari-klien (J8):
     * tanpa menembus soft-delete, id yang bentrok lolos pemeriksaan lalu gagal di level
     * database sebagai 500 tanpa keterangan, pada perangkat lapangan yang tak bisa berbuat
     * apa-apa dengannya.</p>
     */
    @Query(value = "select exists(select 1 from master.outlets where id = :id)",
            nativeQuery = true)
    boolean existsByIdIncludingDeleted(@Param("id") UUID id);

    /**
     * Satu outlet BESERTA provinsi &amp; price code-nya — bahan
     * {@code OutletClient.getOutlet}.
     *
     * <p>Ada sejak {@code OutletClientResponse} ikut membawa {@code provinceName}
     * (15 Agu 2026). {@code findById} polos akan memuat provinsi lewat proxy malas,
     * yakni satu query TAMBAHAN yang tidak terlihat di kode pemanggilnya — dan jalur ini
     * dipakai guard tulis lintas modul, bukan hanya layar.</p>
     *
     * <p>{@code left join fetch o.priceCode} — bukan inner: price code boleh kosong
     * (§4.6), dan inner join akan membuat outlet berharga dasar terbaca sebagai TIDAK
     * ADA oleh setiap pemanggil kontrak client.</p>
     */
    @Query("""
            select o from Outlet o
            join fetch o.province
            left join fetch o.priceCode
            where o.id = :id
            """)
    Optional<Outlet> findByIdWithProvince(@Param("id") UUID id);

    /**
     * Versi BATCH dari {@link #findByIdWithProvince} — bahan
     * {@code OutletClient.getOutlets}.
     *
     * <p>{@code findAllById} polos sudah satu query, tetapi membaca {@code provinceName}
     * dari hasilnya menambah satu query PER OUTLET: N+1 yang lahir bukan dari perulangan
     * yang terlihat, melainkan dari akses field di dalam {@code map}. Paket
     * {@code /sync/pull} membaca puluhan outlet sekaligus, jadi di sanalah ia paling
     * terasa.</p>
     */
    @Query("""
            select o from Outlet o
            join fetch o.province
            left join fetch o.priceCode
            where o.id in :ids
            """)
    List<Outlet> findAllWithProvinceByIdIn(@Param("ids") Collection<UUID> ids);
}
