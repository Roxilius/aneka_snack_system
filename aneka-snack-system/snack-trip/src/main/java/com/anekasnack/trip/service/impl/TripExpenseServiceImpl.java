package com.anekasnack.trip.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.trip.entity.ExpenseCategory;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripExpense;
import com.anekasnack.trip.model.CreateExpenseRequest;
import com.anekasnack.trip.model.ExpenseListSummary;
import com.anekasnack.trip.model.ExpenseResponse;
import com.anekasnack.trip.repository.TripExpenseRepository;
import com.anekasnack.trip.repository.projection.ExpenseCategoryTotal;
import com.anekasnack.trip.service.TripExpenseService;
import com.anekasnack.trip.service.TripLookup;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Biaya trip (API_CONTRACT §12).
 *
 * <p><b>Foto struk belum didukung.</b> §12.1 menyebut varian multipart, tetapi backend
 * ini belum punya infrastruktur penyimpanan berkas sama sekali — memilih tempat simpan
 * (disk lokal vs object storage) adalah keputusan deployment, bukan detail modul trip.
 * Kolom {@code photo_url} tetap ada dan tetap null; dicatat di TECH_DEBT bersama foto
 * activity/FOC/swap yang membutuhkan infrastruktur yang sama.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TripExpenseServiceImpl implements TripExpenseService {

    private final TripExpenseRepository expenseRepository;
    private final TripLookup lookup;
    private final DocumentNumberClient documentNumberClient;

    @Override
    @Transactional
    public ExpenseResponse create(CreateExpenseRequest req, UUID actorId) {
        Trip trip = lookup.resolveTrip(req.tripId());
        // Hanya saat trip berjalan (§12.1). Biaya yang dicatat setelah trip ditutup akan
        // mengubah rekonsiliasi setoran yang sudah difinalisasi — angka yang berubah
        // setelah dicocokkan lebih buruk daripada biaya yang terlambat dicatat.
        lookup.ensureInProgress(trip);

        TripExpense expense = new TripExpense();
        expense.setDocNo(documentNumberClient.next("EX"));   // di dalam transaksi (§8.5)
        expense.setTrip(trip);
        expense.setCategory(req.category());
        expense.setAmount(req.amount());
        expense.setSpentAt(req.spentAt() != null ? req.spentAt() : LocalDateTime.now());
        expense.setNotes(req.notes());
        expense.setCreatedByUserId(actorId);
        expense.setCreatedTz(req.createdTz());
        TripExpense saved = expenseRepository.save(expense);

        log.info("Biaya {} trip {}: {} {}", saved.getDocNo(), trip.getId(), req.category(),
                req.amount());
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public ExpenseListPage list(UUID tripId, ExpenseCategory category, LocalDate dateFrom,
                                LocalDate dateTo, Pageable pageable) {
        LocalDateTime from = dateFrom == null ? null : dateFrom.atStartOfDay();
        // Batas atas EKSKLUSIF di awal hari BERIKUTNYA, bukan LocalTime.MAX: rentang
        // yang berakhir di 23:59:59.999999999 diam-diam melewatkan transaksi pada
        // mikrodetik terakhir hari itu, dan dua rentang berurutan bisa saling tumpang
        // tindih di perbatasan.
        LocalDateTime to = dateTo == null ? null : dateTo.plusDays(1).atStartOfDay();

        var page = expenseRepository.search(tripId, category, from, to, pageable)
                .map(TripExpenseServiceImpl::toResponse);

        // Rekap dihitung DATABASE atas seluruh hasil filter, bukan dijumlahkan dari
        // halaman yang tampil (conventions.md §1) — kalau tidak, "total BBM" berubah
        // setiap kali pengguna pindah halaman.
        List<ExpenseCategoryTotal> totals = expenseRepository.sumByCategory(tripId, category,
                from, to);
        Map<ExpenseCategory, Long> byCategory = totals.stream()
                .collect(Collectors.toMap(ExpenseCategoryTotal::category,
                        ExpenseCategoryTotal::total));
        long totalAmount = totals.stream().mapToLong(ExpenseCategoryTotal::total).sum();

        return new ExpenseListPage(PageResponses.from(page),
                new ExpenseListSummary(totalAmount, byCategory));
    }

    private static ExpenseResponse toResponse(TripExpense e) {
        return new ExpenseResponse(e.getId(), e.getDocNo(), e.getTrip().getId(), e.getCategory(),
                e.getAmount(), e.getPhotoUrl(), e.getSpentAt(), e.getNotes(), e.getCreatedTz());
    }
}
