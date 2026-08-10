package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.ActivityPhoto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ActivityPhotoRepository extends JpaRepository<ActivityPhoto, UUID> {

    /**
     * Foto untuk SEHALAMAN kunjungan sekaligus (anti N+1) — pola yang sama dengan
     * {@code RouteOutletRepository.findByRouteIdInOrderBySequenceOrder}.
     */
    @Query("""
            select p from ActivityPhoto p
            where p.activity.id in :activityIds
            order by p.capturedAt asc
            """)
    List<ActivityPhoto> findByActivityIdIn(@Param("activityIds") Collection<UUID> activityIds);
}
