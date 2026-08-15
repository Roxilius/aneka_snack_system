package com.anekasnack.trip.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.ExpenseCategory;
import com.anekasnack.trip.model.CreateExpenseRequest;
import com.anekasnack.trip.model.ExpenseListSummary;
import com.anekasnack.trip.model.ExpenseResponse;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.UUID;

/** Biaya trip (API_CONTRACT §12). */
public interface TripExpenseService {

    /** POST /expenses — idempotent; hanya saat trip {@code IN_PROGRESS}. */
    ExpenseResponse create(CreateExpenseRequest request, UUID actorId);

    /**
     * GET /expenses — {@code content} + {@code summary.byCategory}.
     *
     * <p>Amplopnya bukan {@code PageResponse} polos: §12.2 menuntut rekap kategori
     * menyertai daftarnya, dan rekap itu dihitung atas SELURUH hasil filter, bukan atas
     * halaman yang sedang tampil.</p>
     */
    ExpenseListPage list(UUID tripId, ExpenseCategory category, LocalDate dateFrom,
                         LocalDate dateTo, Pageable pageable);

    /** Amplop {@code content} + {@code summary} untuk GET /expenses (§12.2). */
    record ExpenseListPage(
            PageResponse<ExpenseResponse> content,
            ExpenseListSummary summary
    ) {
    }
}
