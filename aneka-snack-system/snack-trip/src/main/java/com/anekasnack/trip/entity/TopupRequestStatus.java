package com.anekasnack.trip.entity;

/** Status permintaan top-up sales→warehouse (DB_SCHEMA §3.12.3). */
public enum TopupRequestStatus {
    PENDING,
    FULFILLED,
    PARTIALLY_FULFILLED,
    REJECTED
}
