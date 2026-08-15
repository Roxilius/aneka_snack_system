package com.anekasnack.sales.service.impl;

import com.anekasnack.sales.client.TripSalesTotals;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.repository.TripInvoiceTotals;
import com.anekasnack.sales.repository.TripReceiptTotals;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Agregat penjualan per trip — bahan ringkasan trip & rekonsiliasi setoran (§6.1). */
@ExtendWith(MockitoExtension.class)
class SalesTripClientImplTest {

    private static final UUID TRIP_A = UUID.randomUUID();
    private static final UUID TRIP_B = UUID.randomUUID();

    @Mock
    private InvoiceRepository invoiceRepository;
    @Mock
    private ReceiptRepository receiptRepository;

    @InjectMocks
    private SalesTripClientImpl salesTripClient;

    @Test
    @DisplayName("invoice & receipt digabung per trip tanpa saling melipatgandakan")
    void invoiceDanReceiptDigabung() {
        when(invoiceRepository.sumByTrips(List.of(TRIP_A)))
                .thenReturn(List.of(new TripInvoiceTotals(TRIP_A, 28_500_000L, 10_500_000L)));
        when(receiptRepository.sumByTrips(List.of(TRIP_A)))
                .thenReturn(List.of(new TripReceiptTotals(TRIP_A, 14_000_000L, 4_000_000L)));

        TripSalesTotals hasil = salesTripClient.totalsByTrip(TRIP_A);

        assertThat(hasil.totalSales()).isEqualTo(28_500_000L);
        assertThat(hasil.totalCashCollected()).isEqualTo(14_000_000L);
        assertThat(hasil.totalTransferCollected()).isEqualTo(4_000_000L);
        assertThat(hasil.totalOutstandingReceivable()).isEqualTo(10_500_000L);
    }

    @Test
    @DisplayName("trip berinvoice tapi belum ada pembayaran: penjualan hidup, kas nol")
    void invoiceAdaTapiReceiptBelumAda() {
        when(invoiceRepository.sumByTrips(List.of(TRIP_A)))
                .thenReturn(List.of(new TripInvoiceTotals(TRIP_A, 5_000_000L, 5_000_000L)));
        when(receiptRepository.sumByTrips(List.of(TRIP_A))).thenReturn(List.of());

        TripSalesTotals hasil = salesTripClient.totalsByTrip(TRIP_A);

        // Keadaan NYATA hari ini (TECH_DEBT T-2): invoice ada dari seed, receipt belum
        // pernah terisi. Nol di sini berarti "belum tercatat", bukan "gagal dibaca".
        assertThat(hasil.totalSales()).isEqualTo(5_000_000L);
        assertThat(hasil.totalCashCollected()).isZero();
        assertThat(hasil.totalTransferCollected()).isZero();
    }

    @Test
    @DisplayName("trip tanpa dokumen apa pun absen dari hasil, dan totalsByTrip memberi nol")
    void tripTanpaDokumenMemberiNol() {
        when(invoiceRepository.sumByTrips(List.of(TRIP_B))).thenReturn(List.of());
        when(receiptRepository.sumByTrips(List.of(TRIP_B))).thenReturn(List.of());

        assertThat(salesTripClient.totalsByTrips(List.of(TRIP_B))).isEmpty();
        assertThat(salesTripClient.totalsByTrip(TRIP_B)).isEqualTo(TripSalesTotals.empty());
    }

    @Test
    @DisplayName("daftar trip ditanyakan SEKALI per tabel, bukan sekali per trip")
    void satuQueryPerTabelUntukSeluruhHalaman() {
        when(invoiceRepository.sumByTrips(List.of(TRIP_A, TRIP_B)))
                .thenReturn(List.of(new TripInvoiceTotals(TRIP_A, 1_000L, 0L)));
        when(receiptRepository.sumByTrips(List.of(TRIP_A, TRIP_B)))
                .thenReturn(List.of(new TripReceiptTotals(TRIP_B, 2_000L, 0L)));

        Map<UUID, TripSalesTotals> hasil = salesTripClient.totalsByTrips(List.of(TRIP_A, TRIP_B));

        assertThat(hasil).hasSize(2);
        assertThat(hasil.get(TRIP_A).totalSales()).isEqualTo(1_000L);
        assertThat(hasil.get(TRIP_A).totalCashCollected()).isZero();
        assertThat(hasil.get(TRIP_B).totalSales()).isZero();
        assertThat(hasil.get(TRIP_B).totalCashCollected()).isEqualTo(2_000L);

        verify(invoiceRepository, times(1)).sumByTrips(anyCollection());
        verify(receiptRepository, times(1)).sumByTrips(anyCollection());
    }

    @Test
    @DisplayName("permintaan kosong tidak menyentuh database")
    void permintaanKosongTidakMenyentuhDatabase() {
        assertThat(salesTripClient.totalsByTrips(List.of())).isEmpty();

        verifyNoInteractions(invoiceRepository);
        verifyNoInteractions(receiptRepository);
    }
}
