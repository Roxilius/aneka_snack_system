package com.anekasnack.sales.service.impl;

import com.anekasnack.sales.client.SalesTripClient;
import com.anekasnack.sales.client.TripSalesTotals;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.repository.TripInvoiceTotals;
import com.anekasnack.sales.repository.TripReceiptTotals;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Implementasi {@link SalesTripClient} — agregat penjualan per trip.
 *
 * <p>Dua query, bukan satu join: invoice dan receipt adalah dua tabel yang tidak punya
 * hubungan satu-ke-satu (satu receipt boleh melunasi beberapa invoice, §8.5), sehingga
 * menggabungkannya dalam satu {@code join} melipatgandakan baris dan membuat kedua
 * jumlahnya ikut berlipat. Kesalahan seperti itu tidak memunculkan galat — hanya angka
 * yang terlalu besar.</p>
 */
@Service
@RequiredArgsConstructor
public class SalesTripClientImpl implements SalesTripClient {

    private final InvoiceRepository invoiceRepository;
    private final ReceiptRepository receiptRepository;

    @Override
    @Transactional(readOnly = true)
    public TripSalesTotals totalsByTrip(UUID tripId) {
        return totalsByTrips(List.of(tripId)).getOrDefault(tripId, TripSalesTotals.empty());
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, TripSalesTotals> totalsByTrips(Collection<UUID> tripIds) {
        if (tripIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, TripInvoiceTotals> invoices = invoiceRepository.sumByTrips(tripIds).stream()
                .collect(Collectors.toMap(TripInvoiceTotals::tripId, t -> t));
        Map<UUID, TripReceiptTotals> receipts = receiptRepository.sumByTrips(tripIds).stream()
                .collect(Collectors.toMap(TripReceiptTotals::tripId, t -> t));

        // Hanya trip yang PUNYA dokumen yang masuk hasil — trip tanpa apa pun sengaja
        // absen, dan pemanggil memakai TripSalesTotals.empty(). Membedakan "belum ada
        // dokumen" dari "semuanya nol" tidak berguna bagi layar, tetapi absen membuat
        // ukuran hasil sejalan dengan pola client batch lain di repo ini.
        Map<UUID, TripSalesTotals> hasil = new LinkedHashMap<>();
        Set<UUID> berdokumen = Stream.concat(invoices.keySet().stream(), receipts.keySet().stream())
                .collect(Collectors.toCollection(java.util.LinkedHashSet::new));
        for (UUID tripId : berdokumen) {
            TripInvoiceTotals inv = invoices.get(tripId);
            TripReceiptTotals rcp = receipts.get(tripId);
            hasil.put(tripId, new TripSalesTotals(
                    inv == null ? 0L : inv.totalSales(),
                    rcp == null ? 0L : rcp.cashAmount(),
                    rcp == null ? 0L : rcp.transferAmount(),
                    inv == null ? 0L : inv.outstanding()));
        }
        return hasil;
    }
}
