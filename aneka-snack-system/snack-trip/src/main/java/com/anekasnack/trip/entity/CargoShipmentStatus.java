package com.anekasnack.trip.entity;

/** Status kiriman cargo (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum CargoShipmentStatus {
    IN_TRANSIT,
    PICKED_UP,
    CANCELED
}
