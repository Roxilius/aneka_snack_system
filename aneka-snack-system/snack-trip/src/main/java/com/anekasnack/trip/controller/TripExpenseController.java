package com.anekasnack.trip.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.trip.entity.ExpenseCategory;
import com.anekasnack.trip.model.CreateExpenseRequest;
import com.anekasnack.trip.model.ExpenseResponse;
import com.anekasnack.trip.service.TripExpenseService;
import com.anekasnack.trip.service.TripExpenseService.ExpenseListPage;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Biaya trip (API_CONTRACT §12).
 *
 * <p>Hanya menerima JSON. Varian multipart untuk foto struk yang disebut §12.1 belum
 * bisa dilayani — backend belum punya infrastruktur penyimpanan berkas sama sekali;
 * tercatat sebagai utang bersama foto activity/FOC/swap.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/expenses")
@RequiredArgsConstructor
public class TripExpenseController {

    private final TripExpenseService tripExpenseService;

    /** Idempotent: dicatat sales dari lapangan lewat outbox mobile. */
    @PostMapping
    @PreAuthorize("hasAuthority('expense:create')")
    @Idempotent
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ExpenseResponse> create(@Valid @RequestBody CreateExpenseRequest request,
                                               Authentication authentication,
                                               HttpServletRequest http) {
        return ApiResponse.created(
                tripExpenseService.create(request, UUID.fromString(authentication.getName())),
                "Biaya berhasil dicatat", http.getRequestURI());
    }

    /**
     * Dijaga {@code expense:read}, bukan {@code expense:create}.
     *
     * <p>Sebelumnya izin TULIS yang menjaga BACA: hak owner membaca rekap biaya kebetulan
     * berasal dari hak MENCATATNYA, dan keduanya mustahil dipisah. Padahal yang mencatat
     * adalah sales di lapangan sedangkan yang membaca rekapnya adalah owner di layar
     * detail trip (V003 §9.11).</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('expense:read')")
    public ApiResponse<ExpenseListPage> list(
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) ExpenseCategory category,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateTo,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                tripExpenseService.list(tripId, category, dateFrom, dateTo, pageable),
                "Operation successful", http.getRequestURI());
    }
}
