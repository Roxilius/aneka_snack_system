package com.anekasnack.master.service;

import com.anekasnack.master.client.ProvinceClient;
import com.anekasnack.master.model.ProvinceResponse;
import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * Use case provinsi — data referensi baca-saja (API_CONTRACT §4.8, FR-MD-03) sekaligus impl
 * kontrak lintas modul {@link ProvinceClient}, pola yang sama dengan
 * {@code OutletService extends OutletClient}.
 */
public interface ProvinceService extends ProvinceClient {

    PageResponse<ProvinceResponse> list(String search, Pageable pageable);

    ProvinceResponse get(UUID id);
}
