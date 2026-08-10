package com.anekasnack.reporting.entity;

/** Tipe nilai system setting (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint). */
public enum SettingValueType {
    STRING,
    INTEGER,
    BOOLEAN,
    ENUM,
    URL,
    JSON
}
