package com.anekasnack.stock.service.impl;

import com.anekasnack.stock.client.BalanceExportRow;
import com.anekasnack.stock.client.MovementExportRow;
import com.anekasnack.stock.client.StockExportClient;
import com.anekasnack.stock.client.StockExportTotals;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.entity.StockBalance;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.entity.StockMovement;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.StockLocationRepository;
import com.anekasnack.stock.repository.StockMovementRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Sisi baca stok untuk ekspor laporan (kontrak {@code StockExportClient}).
 *
 * <p>Ditaruh di modul PEMILIK datanya dan hanya membaca tabelnya sendiri — modul reporting
 * memanggil interface-nya, bukan menjoin {@code stock_movements}/{@code stock_balances} lewat
 * view, supaya laporan tetap benar bila kelak stok pindah ke schema atau service tersendiri.
 * Alasan yang sama sudah dicatat di {@link StockDashboardClientImpl}.</p>
 *
 * <p>Penamaannya {@code *ClientImpl} mengikuti konvensi modul ini, bukan {@code *QueryService}
 * seperti {@code snack-sales}/{@code snack-trip}. Dua konvensi itu memang hidup berdampingan
 * di repo ini; yang dipilih adalah yang cocok dengan modul yang disentuh, sebab satu modul
 * yang memakai dua pola sekaligus lebih membingungkan daripada dua modul yang berbeda.</p>
 */
@Service
@RequiredArgsConstructor
public class StockExportClientImpl implements StockExportClient {

    /**
     * Urutan baris sheet Saldo. Ditetapkan DI SINI, bukan diserahkan ke urutan bawaan
     * database: berkas yang barisnya berpindah-pindah antar perakitan tidak bisa
     * dibandingkan dengan berkas bulan lalu, dan membandingkan dua periode adalah alasan
     * utama laporan saldo diminta.
     */
    private static final Sort BALANCE_ORDER =
            Sort.by("location.name").ascending()
                    .and(Sort.by("productId").ascending())
                    .and(Sort.by("condition").ascending());

    private final StockMovementRepository movementRepository;
    private final StockBalanceRepository balanceRepository;
    private final StockLocationRepository locationRepository;

    @Override
    @Transactional(readOnly = true)
    public List<MovementExportRow> movements(Instant from, Instant to, UUID productId,
                                             UUID locationId, StockMovementType type,
                                             int maxRows) {
        return search(from, to, productId, locationId, type, null, maxRows);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MovementExportRow> movementsByUser(Instant from, Instant to, UUID userId,
                                                   int maxRows) {
        // userId null mengembalikan daftar KOSONG, bukan seluruh pengguna: laporan aktivitas
        // selalu tentang seseorang, dan parameter yang tertinggal kosong akan menerbitkan
        // berkas 50.000 baris atas nama orang yang salah — kekeliruan yang tidak menerbitkan
        // galat, hanya laporan yang salah tentang orang.
        if (userId == null) {
            return List.of();
        }
        return search(from, to, null, null, null, userId, maxRows);
    }

    @Override
    @Transactional(readOnly = true)
    public List<BalanceExportRow> balances(UUID locationId, UUID productId, int maxRows) {
        // Query `search` yang sudah ada dipakai ulang apa adanya — ia sudah `join fetch`
        // lokasinya, dan menulis query kedua untuk saringan yang sama berarti dua tempat
        // yang bisa menyimpang. Yang ditambahkan hanya urutannya (lihat BALANCE_ORDER);
        // `condition` sengaja null: sheet ini justru memisahkan ketiga kondisi.
        return balanceRepository
                .search(locationId, productId, null,
                        PageRequest.of(0, maxRows + 1, BALANCE_ORDER))
                .getContent()
                .stream()
                .map(StockExportClientImpl::toBalanceRow)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public StockExportTotals stockTotals(Instant from, Instant to, UUID productId,
                                         UUID locationId) {
        StockExportTotals totals =
                movementRepository.sumForExport(utc(from), utc(to), productId, locationId);
        // Periode tanpa satu pun mutasi adalah kejadian yang SAH (E1), bukan kegagalan.
        return totals != null ? totals : StockExportTotals.empty();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> locationNames(Collection<UUID> locationIds) {
        if (locationIds == null || locationIds.isEmpty()) {
            return Map.of();
        }
        // findAllById, bukan getLocation berulang: baris ledger memajang asal DAN tujuan,
        // sehingga berkas 50.000 baris akan memanggil versi satu-satu sampai 100.000 kali.
        Map<UUID, String> names = new HashMap<>();
        for (StockLocation l : locationRepository.findAllById(locationIds)) {
            names.put(l.getId(), l.getName());
        }
        return names;
    }

    private List<MovementExportRow> search(Instant from, Instant to, UUID productId,
                                           UUID locationId, StockMovementType type,
                                           UUID userId, int maxRows) {
        // maxRows + 1: pemanggil membedakan hasil yang PAS dari yang TERPOTONG, dan hanya
        // bisa melakukannya bila menerima satu baris lebih banyak daripada batasnya.
        return movementRepository
                .searchForExport(utc(from), utc(to), productId, locationId, type, userId,
                        PageRequest.of(0, maxRows + 1))
                .stream()
                .map(StockExportClientImpl::toMovementRow)
                .toList();
    }

    private static MovementExportRow toMovementRow(StockMovement m) {
        StockLocation from = m.getFromLocation();
        StockLocation to = m.getToLocation();
        return new MovementExportRow(
                m.getId(),
                m.getProductId(),
                m.getCondition().name(),
                m.getQty(),
                m.getMovementType().name(),
                // Keduanya boleh null, dan bentuk itulah yang membedakan jenis mutasi tanpa
                // membaca movementType: IN hanya punya tujuan, OUT hanya punya asal.
                from == null ? null : from.getId(),
                to == null ? null : to.getId(),
                m.getRefType().name(),
                m.getRefId(),
                m.getNotes(),
                m.getCreatedByUserId(),
                instant(m.getCreatedAt()),
                m.getCreatedTz());
    }

    private static BalanceExportRow toBalanceRow(StockBalance b) {
        StockLocation l = b.getLocation();
        return new BalanceExportRow(
                l.getId(),
                l.getType().name(),
                b.getProductId(),
                b.getCondition().name(),
                b.getQty());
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
