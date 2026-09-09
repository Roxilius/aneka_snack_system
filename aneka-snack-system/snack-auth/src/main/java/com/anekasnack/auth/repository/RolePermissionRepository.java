package com.anekasnack.auth.repository;

import com.anekasnack.auth.entity.RolePermission;
import com.anekasnack.auth.entity.RolePermissionId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface RolePermissionRepository extends JpaRepository<RolePermission, RolePermissionId> {

    /**
     * Izin efektif role dalam format {@code resource:action} (API_CONTRACT §2.1).
     * Entity join eksplisit karena RolePermission menyimpan UUID polos
     * (PDD §2.4.2 — tanpa asosiasi ORM).
     */
    @Query("""
            select concat(p.resource, ':', p.action)
            from RolePermission rp join Permission p on p.id = rp.permissionId
            where rp.roleId = :roleId
            order by p.resource, p.action
            """)
    List<String> findPermissionStrings(@Param("roleId") UUID roleId);

    /**
     * Izin efektif berdasarkan NAMA role — dipakai JwtAuthenticationFilter,
     * karena access token hanya membawa claim {@code role} berupa nama
     * (API_CONTRACT §2.5 mengunci claim: sub, email, role, iat, exp).
     *
     * <p>Role di-resolusi lewat subquery, bukan {@code join Role}: dengan
     * join, planner memilih Seq Scan seluruh {@code role_permissions} lalu
     * memfilter nama role per baris (78 buffer). Subquery memaksa
     * {@code roles_name_key} dipakai lebih dulu sehingga hanya baris role
     * tersebut yang disentuh — terukur <b>7 buffer</b> (EXPLAIN ANALYZE,
     * 16 Jul 2026).</p>
     *
     * <p>Hasilnya di-cache per role oleh RolePermissionCache, jadi query ini
     * jarang benar-benar dieksekusi.</p>
     */
    @Query("""
            select concat(p.resource, ':', p.action)
            from RolePermission rp
            join Permission p on p.id = rp.permissionId
            where rp.roleId = (select r.id from Role r where r.name = :roleName)
            order by p.resource, p.action
            """)
    List<String> findPermissionStringsByRoleName(@Param("roleName") String roleName);

    /**
     * Bulk delete mapping satu role (replace PUT /roles/{id}/permissions).
     * @Modifying JPQL dieksekusi LANGSUNG ke DB — kalau lewat repo.delete()
     * per entity, Hibernate menjadwalkan INSERT sebelum DELETE dalam flush
     * yang sama sehingga insert ulang pair (role_id, permission_id) yang
     * dipertahankan melanggar PK komposit.
     */
    @Modifying
    @Query("delete from RolePermission rp where rp.roleId = :roleId")
    void deleteByRoleId(@Param("roleId") UUID roleId);

    /**
     * Berapa peran LAIN yang masih memegang sebuah izin — pagar lockout
     * {@code PUT /roles/{id}/permissions} (UC-O-14 E2).
     *
     * <p>Yang dihitung {@code distinct rp.roleId}, bukan barisnya: satu peran hanya
     * bisa punya satu baris per izin (PK komposit), tapi menghitung baris membuat
     * jawabannya bergantung pada bentuk tabel alih-alih pada pertanyaannya —
     * "masih ADA yang memegangnya?".</p>
     *
     * <p>Izin dicocokkan sebagai {@code resource:action}, bentuk yang sama dengan
     * {@link #findPermissionStrings} dan dengan authority di
     * {@code @PreAuthorize} — supaya yang dijaga persis string yang menentukan akses,
     * bukan sepasang kolom yang kebetulan menyusunnya.</p>
     */
    @Query("""
            select count(distinct rp.roleId)
            from RolePermission rp join Permission p on p.id = rp.permissionId
            where concat(p.resource, ':', p.action) = :permission
              and rp.roleId <> :excludeRoleId
            """)
    long countOtherRolesWithPermission(@Param("permission") String permission,
                                       @Param("excludeRoleId") UUID excludeRoleId);
}
