package com.anekasnack.trip.service.impl;

import com.anekasnack.trip.client.TripClosureExportRow;
import com.anekasnack.trip.client.TripClosureExportTotals;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripClosure;
import com.anekasnack.trip.repository.TripClosureRepository;
import com.anekasnack.trip.service.TripExportQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

/**
 * Sisi baca trip untuk ekspor Laporan Trip Closure (kontrak {@code TripExportClient}).
 *
 * <p>Ditaruh di modul PEMILIK datanya dan hanya membaca tabelnya sendiri — modul reporting
 * memanggil interface-nya, bukan menjoin {@code trip.trip_closures} lewat view, supaya
 * laporan tetap benar bila kelak modul trip pindah ke schema atau service tersendiri.
 * Alasan yang sama sudah dicatat di {@code StockDashboardClientImpl}.</p>
 *
 * <p><b>Tidak memanggil modul penjualan sama sekali.</b> Seluruh angka uang di laporan ini
 * datang dari baris {@code trip_closures} — potret yang dibekukan saat trip ditutup, yang
 * ditandatangani, dan yang harus muncul di berkas. Menghitung ulang dari
 * {@code sales.invoices} hari ini akan menghasilkan angka berbeda untuk trip yang kuitansinya
 * kemudian di-void: satu angka, dua sumber, dan yang berselisih adalah laporan penutupan
 * terhadap dokumen penutupannya sendiri.</p>
 */
@Service
@RequiredArgsConstructor
public class TripExportQueryServiceImpl implements TripExportQueryService {

    private final TripClosureRepository closureRepository;

    @Override
    @Transactional(readOnly = true)
    public List<TripClosureExportRow> closures(Instant from, Instant to, UUID salesUserId,
                                               int maxRows) {
        // maxRows + 1: pemanggil membedakan hasil yang PAS dari hasil yang TERPOTONG, dan
        // hanya bisa melakukannya bila ia menerima satu baris lebih banyak daripada batasnya.
        // Memotong tepat di batas membuat periode yang kebetulan berisi persis maxRows baris
        // ditolak REPORT_EXPORT_TOO_LARGE walau berkasnya utuh.
        return closureRepository
                .searchForExport(utc(from), utc(to), salesUserId, PageRequest.of(0, maxRows + 1))
                .stream()
                .map(TripExportQueryServiceImpl::toRow)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public TripClosureExportTotals closureTotals(Instant from, Instant to, UUID salesUserId) {
        TripClosureExportTotals totals =
                closureRepository.sumForExport(utc(from), utc(to), salesUserId);
        // Agregat tanpa `group by` selalu satu baris, tapi konstruktor JPQL bisa memulangkan
        // null bila providernya tak menemukan baris sama sekali — dan periode kosong adalah
        // kejadian yang SAH di sini (E1), bukan kegagalan.
        return totals != null ? totals : TripClosureExportTotals.empty();
    }

    private static TripClosureExportRow toRow(TripClosure c) {
        Trip t = c.getTrip();
        return new TripClosureExportRow(
                c.getId(),
                c.getDocNo(),
                t.getId(),
                t.getSalesUserId(),
                t.getRouteId(),
                t.getPlannedStartDate(),
                instant(t.getActualStartAt()),
                instant(t.getActualEndAt()),
                c.getTotalSales(),
                c.getTotalCashCollected(),
                c.getTotalTransferCollected(),
                c.getTotalOutstandingReceivable(),
                c.getTotalExpense(),
                c.getCashDeposited(),
                c.getNotes(),
                c.getClosedByUserId(),
                instant(c.getClosedAt()),
                c.getCreatedTz());
    }

    /**
     * Kolom {@code timestamp without time zone} berisi UTC (DB_SCHEMA §1) — perjanjian tak
     * tertulis yang hanya benar bagi pihak yang mengetahuinya. Kontrak {@code -client}
     * membawanya sebagai {@link Instant} supaya tetap benar bila kelak dilewatkan batas proses.
     */
    private static Instant instant(LocalDateTime value) {
        return value == null ? null : value.toInstant(ZoneOffset.UTC);
    }

    private static LocalDateTime utc(Instant value) {
        return LocalDateTime.ofInstant(value, ZoneOffset.UTC);
    }
}
