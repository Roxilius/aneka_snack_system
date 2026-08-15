package com.anekasnack.trip.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.trip.entity.ExpenseCategory;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripExpense;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.CreateExpenseRequest;
import com.anekasnack.trip.model.ExpenseResponse;
import com.anekasnack.trip.repository.TripExpenseRepository;
import com.anekasnack.trip.repository.projection.ExpenseCategoryTotal;
import com.anekasnack.trip.service.TripExpenseService.ExpenseListPage;
import com.anekasnack.trip.service.TripLookup;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Biaya trip (§12) — rekap kategori dihitung DATABASE, bukan dijumlahkan dari halaman. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TripExpenseServiceImplTest {

    private static final UUID TRIP_ID = UUID.randomUUID();
    private static final UUID AKTOR = UUID.randomUUID();

    @Mock
    private TripExpenseRepository expenseRepository;
    @Mock
    private TripLookup lookup;
    @Mock
    private DocumentNumberClient documentNumberClient;

    @InjectMocks
    private TripExpenseServiceImpl service;

    private Trip trip;

    @BeforeEach
    void setUp() {
        trip = new Trip();
        trip.setId(TRIP_ID);
        trip.setStatus(TripStatus.IN_PROGRESS);

        when(lookup.resolveTrip(TRIP_ID)).thenReturn(trip);
        when(documentNumberClient.next("EX")).thenReturn("EX-0826-000001");
        when(expenseRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    @DisplayName("biaya tercatat ber-docNo EX dan mewarisi createdTz klien")
    void biayaTercatat() {
        ExpenseResponse hasil = service.create(new CreateExpenseRequest(TRIP_ID,
                ExpenseCategory.FUEL, 250_000L, null, "Pertamax", "Asia/Makassar"), AKTOR);

        assertThat(hasil.docNo()).isEqualTo("EX-0826-000001");
        assertThat(hasil.amount()).isEqualTo(250_000L);
        assertThat(hasil.createdTz()).isEqualTo("Asia/Makassar");
        // Foto struk belum didukung — kolomnya ada, isinya null (utang infrastruktur berkas).
        assertThat(hasil.photoUrl()).isNull();
    }

    @Test
    @DisplayName("trip yang tidak berjalan menolak pencatatan biaya")
    void tripTidakBerjalanDitolak() {
        org.mockito.Mockito.doThrow(new BusinessException(ErrorCode.TRIP_NOT_ACTIVE, "CLOSED"))
                .when(lookup).ensureInProgress(trip);

        assertThatThrownBy(() -> service.create(new CreateExpenseRequest(TRIP_ID,
                ExpenseCategory.FUEL, 1L, null, null, "Asia/Jakarta"), AKTOR))
                .isInstanceOf(BusinessException.class);

        verify(expenseRepository, never()).save(any());
    }

    @Test
    @DisplayName("summary.byCategory berasal dari query group-by, dan totalnya konsisten")
    void rekapKategoriDariDatabase() {
        Page<TripExpense> page = new PageImpl<>(List.of(), PageRequest.of(0, 20), 0);
        when(expenseRepository.search(any(), any(), any(), any(), any())).thenReturn(page);
        when(expenseRepository.sumByCategory(any(), any(), any(), any())).thenReturn(List.of(
                new ExpenseCategoryTotal(ExpenseCategory.FUEL, 800_000L),
                new ExpenseCategoryTotal(ExpenseCategory.FOOD, 400_000L)));

        ExpenseListPage hasil = service.list(TRIP_ID, null, null, null, PageRequest.of(0, 20));

        assertThat(hasil.summary().byCategory())
                .containsEntry(ExpenseCategory.FUEL, 800_000L)
                .containsEntry(ExpenseCategory.FOOD, 400_000L);
        // Kategori tanpa biaya sengaja TIDAK muncul sebagai nol: tujuh baris yang enam
        // di antaranya Rp 0 justru menyembunyikan yang satu-satunya berisi.
        assertThat(hasil.summary().byCategory()).hasSize(2);
        assertThat(hasil.summary().totalAmount()).isEqualTo(1_200_000L);
    }

    @Test
    @DisplayName("dateTo diterjemahkan ke awal hari BERIKUTNYA (eksklusif), bukan 23:59:59")
    void batasAtasEksklusifDiAwalHariBerikutnya() {
        Page<TripExpense> page = new PageImpl<>(List.of(), PageRequest.of(0, 20), 0);
        when(expenseRepository.search(any(), any(), any(), any(), any())).thenReturn(page);
        when(expenseRepository.sumByCategory(any(), any(), any(), any())).thenReturn(List.of());

        service.list(TRIP_ID, null, LocalDate.of(2026, 8, 1), LocalDate.of(2026, 8, 31),
                PageRequest.of(0, 20));

        ArgumentCaptor<LocalDateTime> from = ArgumentCaptor.forClass(LocalDateTime.class);
        ArgumentCaptor<LocalDateTime> to = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(expenseRepository).search(eq(TRIP_ID), isNull(), from.capture(), to.capture(),
                any());
        assertThat(from.getValue()).isEqualTo(LocalDateTime.of(2026, 8, 1, 0, 0));
        assertThat(to.getValue()).isEqualTo(LocalDateTime.of(2026, 9, 1, 0, 0));
    }
}
