package com.anekasnack.reporting.service;

import com.anekasnack.reporting.model.SettingValueItem;
import com.anekasnack.reporting.model.SystemSettingResponse;
import com.anekasnack.common.event.AuditActor;

import java.util.List;

/** Baca & ubah pengaturan global (UC-O-25, FR-SET-01..02). */
public interface SystemSettingService {

    /** @param category null/kosong = seluruh kategori */
    List<SystemSettingResponse> list(String category);

    SystemSettingResponse update(String key, String value, AuditActor ctx);

    /** Simpan sekelompok pengaturan; semua berhasil atau tak satu pun tersimpan. */
    List<SystemSettingResponse> updateAll(List<SettingValueItem> items, AuditActor ctx);
}
