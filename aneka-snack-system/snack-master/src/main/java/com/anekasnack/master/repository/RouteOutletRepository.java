package com.anekasnack.master.repository;

import com.anekasnack.master.entity.RouteOutlet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface RouteOutletRepository extends JpaRepository<RouteOutlet, UUID> {

    /**
     * Susunan outlet SATU route — join fetch outlet agar outletName terisi
     * tanpa N+1; urut sesuai index (route_id, sequence_order).
     */
    @Query("""
            select ro from RouteOutlet ro join fetch ro.outlet
            where ro.route.id = :routeId
            order by ro.sequenceOrder
            """)
    List<RouteOutlet> findByRouteIdOrderBySequenceOrder(@Param("routeId") UUID routeId);

    /** Susunan outlet SEHALAMAN route sekaligus (anti N+1 di list). */
    @Query("""
            select ro from RouteOutlet ro join fetch ro.outlet
            where ro.route.id in :routeIds
            order by ro.route.id, ro.sequenceOrder
            """)
    List<RouteOutlet> findByRouteIdInOrderBySequenceOrder(@Param("routeIds") Collection<UUID> routeIds);

    /** Bulk delete satu statement — dipakai pola replace saat assign ulang. */
    @Modifying
    @Query("delete from RouteOutlet ro where ro.route.id = :routeId")
    void deleteByRouteId(@Param("routeId") UUID routeId);
}
