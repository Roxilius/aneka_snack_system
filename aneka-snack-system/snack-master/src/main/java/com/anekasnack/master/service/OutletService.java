package com.anekasnack.master.service;

import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.entity.OutletStatus;
import com.anekasnack.master.model.OutletRequest;
import com.anekasnack.master.model.OutletResponse;
import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * Use case outlet (API_CONTRACT §4.5, FR-MD-03/04) sekaligus impl kontrak
 * lintas modul {@link OutletClient}.
 */
public interface OutletService extends OutletClient {

    PageResponse<OutletResponse> list(OutletStatus status, String search, UUID provinceId,
                                      Pageable pageable);

    PageResponse<OutletResponse> pendingApproval(Pageable pageable);

    /**
     * Satu outlet — sumber halaman detail {@code /owner/outlets/{id}}.
     *
     * <p>Berbeda dari {@link #getOutlet(UUID)} yang melayani modul lain lewat
     * {@link OutletClient}: yang itu hanya membawa id/nama/status secukupnya untuk
     * memeriksa outlet layak transaksi, sedangkan ini membawa {@code OutletResponse}
     * penuh (alamat, kontak, koordinat, price code, catatan persetujuan) yang memang
     * dipajang layar.</p>
     */
    OutletResponse get(UUID id);

    /**
     * @param isOwner {@code true} → langsung ACTIVE + approvedBy terisi;
     *                {@code false} (sales/warehouse) → PENDING_APPROVAL.
     */
    OutletResponse create(OutletRequest request, UUID userId, boolean isOwner);

    OutletResponse update(UUID id, OutletRequest request);

    /**
     * Hanya outlet PENDING_APPROVAL yang bisa di-approve (OUTLET_NOT_PENDING).
     *
     * @param notes catatan opsional owner — disimpan ke approval_notes
     */
    OutletResponse approve(UUID id, UUID approverUserId, String notes);

    void delete(UUID id);
}
