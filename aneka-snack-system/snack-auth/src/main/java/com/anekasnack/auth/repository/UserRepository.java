package com.anekasnack.auth.repository;

import com.anekasnack.auth.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    /**
     * Join fetch role agar akses role di luar sesi tidak LazyInit.
     * @SQLRestriction pada User otomatis menyaring user ter-soft-delete.
     */
    @Query("select u from User u join fetch u.role where lower(u.email) = lower(:email)")
    Optional<User> findByEmailWithRole(@Param("email") String email);

    @Query("select u from User u join fetch u.role where u.id = :id")
    Optional<User> findByIdWithRole(@Param("id") UUID id);

    /**
     * List berfilter (API_CONTRACT §4.1) — join fetch role agar role.name
     * terisi tanpa N+1; countQuery terpisah tanpa fetch (pola
     * ProductRepository snack-master).
     *
     * <p>{@code searchPattern} sudah lowercase + berpola {@code %...%} dari
     * service — lihat catatan ProductRepository soal lower(bytea).</p>
     */
    @Query(value = """
            select u from User u join fetch u.role r
            where (:roleName is null or r.name = :roleName)
              and (:searchPattern is null
                   or lower(u.fullName) like :searchPattern
                   or lower(u.email) like :searchPattern)
            """,
            countQuery = """
            select count(u) from User u
            where (:roleName is null or u.role.name = :roleName)
              and (:searchPattern is null
                   or lower(u.fullName) like :searchPattern
                   or lower(u.email) like :searchPattern)
            """)
    Page<User> search(@Param("roleName") String roleName,
                      @Param("searchPattern") String searchPattern,
                      Pageable pageable);

    /**
     * Cek email TERMASUK baris ter-soft-delete — wajib native karena
     * @SQLRestriction menyaring deleted_at, padahal users.email UNIQUE
     * global (DB_SCHEMA §3.1): tanpa ini email bekas user terhapus lolos
     * validasi lalu meledak di constraint DB (500), bukan 409.
     */
    @Query(value = "select exists(select 1 from auth.users where lower(email) = lower(:email))",
            nativeQuery = true)
    boolean existsByEmailIncludingDeleted(@Param("email") String email);

    /**
     * Sama dengan {@link #existsByEmailIncludingDeleted}, tapi MENGECUALIKAN user yang
     * sedang disunting — dipakai PUT /users/{id} (API_CONTRACT §4.1).
     *
     * <p>Varian tersendiri, bukan memakai yang di atas apa adanya: email user itu sendiri
     * tentu saja sudah ada di tabel, sehingga setiap update — bahkan yang tak menyentuh
     * email sama sekali — akan ditolak 409 oleh dirinya sendiri.</p>
     */
    @Query(value = "select exists(select 1 from auth.users "
            + "where lower(email) = lower(:email) and id <> :id)",
            nativeQuery = true)
    boolean existsByEmailIncludingDeletedAndIdNot(@Param("email") String email,
                                                  @Param("id") UUID id);

    /**
     * Pelabelan lintas modul ({@code UserClient}) — TERMASUK user ter-soft-delete.
     *
     * <p>Native karena {@code @SQLRestriction} menyaring {@code deleted_at}, sedangkan
     * di sini justru sebaliknya yang benar: invoice dan kunjungan yang dibuat staf yang
     * sudah keluar tetap ada di riwayat, dan menyembunyikan namanya membuat baris lama
     * tampak dibuat "oleh tak-dikenal" padahal datanya utuh. Pola native-menembus-soft-delete
     * yang sama sudah dipakai {@link #existsByEmailIncludingDeleted}.</p>
     *
     * <p>Batch (IN), bukan satu-satu: dipakai melabeli daftar invoice & riwayat kunjungan.</p>
     */
    @Query(value = "select * from auth.users where id in (:ids)", nativeQuery = true)
    List<User> findAllByIdIncludingDeleted(@Param("ids") Collection<UUID> ids);

    /**
     * Baris layar PENILAIAN lintas modul ({@code UserClient.listActiveByRole}) — user
     * AKTIF ber-role tertentu, terurut nama.
     *
     * <p>JPQL biasa, bukan native seperti {@link #findAllByIdIncludingDeleted}: di sini
     * {@code @SQLRestriction("deleted_at IS NULL")} pada {@code User} justru MEMBANTU —
     * yang dibutuhkan memang hanya user yang belum keluar. Menembusnya lewat native
     * akan mengembalikan staf ter-soft-delete sebagai baris yang bisa dinilai.</p>
     *
     * <p>{@code join}, bukan {@code join fetch}: yang keluar dari sini hanya id, nama,
     * dan email ({@code UserClientResponse}) — role-nya sendiri tidak pernah dibaca,
     * jadi mem-fetch-nya hanya menambah kolom yang dibuang.</p>
     */
    @Query("""
            select u from User u join u.role r
            where r.name = :roleName and u.isActive = true
            order by u.fullName
            """)
    List<User> findActiveByRoleName(@Param("roleName") String roleName);
}
