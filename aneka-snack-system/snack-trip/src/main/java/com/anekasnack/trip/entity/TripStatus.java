package com.anekasnack.trip.entity;

/** Status trip (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum TripStatus {
    PLANNED,
    IN_PROGRESS,
    CLOSED
}
