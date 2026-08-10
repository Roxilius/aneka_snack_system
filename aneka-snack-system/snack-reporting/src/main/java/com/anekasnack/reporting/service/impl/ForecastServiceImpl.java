package com.anekasnack.reporting.service.impl;

import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.reporting.model.ForecastProductResponse;
import com.anekasnack.reporting.service.ForecastService;
import com.anekasnack.stock.client.StockForecastClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Forecast kebutuhan produksi (API_CONTRACT §14.4).
 *
 * <p><b>Seluruh data lintas modul diambil lewat interface {@code -client}, bukan lewat
 * view database.</b> View mengunci reporting dan stock ke satu database; lewat client,
 * forecast tetap benar bila salah satu modul kelak dipindah ke schema/database/service
 * tersendiri. Tidak ada lagi view agregat di sistem ini — {@code receivables} (V004),
 * satu-satunya yang tersisa, dibongkar 9 Agu 2026 menjadi query di repository.</p>
 *
 * <p><b>Batas ketelitian yang perlu diketahui pembaca angkanya:</b> selama modul sales
 * belum ada, "terjual" diukur dari stok yang KELUAR ke outlet, bukan dari baris invoice.
 * Konsinyasi yang dititipkan tapi belum laku ikut terhitung dan retur belum mengurangi,
 * jadi rata-rata jualnya cenderung LEBIH BESAR dari permintaan sebenarnya — dan saran
 * produksinya ikut condong berlebih. Saat modul sales jadi, sumbernya pindah ke baris
 * invoice (lihat DEV_TASKS).</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ForecastServiceImpl implements ForecastService {

    /** Batas hari cover yang dilaporkan saat produk praktis tidak pernah terjual. */
    private static final int DAYS_COVER_CAP = 999;

    private final ProductClient productClient;
    private final StockForecastClient stockClient;

    @Override
    @Transactional(readOnly = true)
    public List<ForecastProductResponse> forecastProducts(int period, UUID productId) {
        List<ProductClientResponse> products = resolveProducts(productId);
        if (products.isEmpty()) {
            return List.of();
        }

        Set<UUID> ids = products.stream().map(ProductClientResponse::id).collect(Collectors.toSet());
        // Dua panggilan batch, bukan dua panggilan per produk — N+1 lintas modul adalah
        // hal yang paling mahal di arsitektur ini (conventions.md §3.5).
        Map<UUID, Long> sellable = stockClient.sellableQtyByProduct(ids);
        Map<UUID, Long> outflow = stockClient.outflowQtyByProduct(ids, LocalDate.now().minusDays(period));

        return products.stream()
                .map(p -> toForecast(p, period,
                        sellable.getOrDefault(p.id(), 0L),
                        outflow.getOrDefault(p.id(), 0L)))
                .sorted(Comparator.comparingInt(ForecastProductResponse::estimatedDaysCover))
                .toList();
    }

    private List<ProductClientResponse> resolveProducts(UUID productId) {
        if (productId == null) {
            return productClient.listActiveProducts();
        }
        return productClient.getProduct(productId).map(List::of).orElseGet(List::of);
    }

    private ForecastProductResponse toForecast(ProductClientResponse product, int period,
                                                long sellableQty, long outflowQty) {
        // Dibulatkan ke atas: rata-rata 0,4/hari yang dibulatkan ke 0 akan membuat
        // estimatedDaysCover tak terhingga dan produk yang benar-benar bergerak
        // terbaca "aman selamanya".
        int movingAverage = (int) Math.ceil((double) outflowQty / period);

        int daysCover = movingAverage <= 0
                ? DAYS_COVER_CAP
                : (int) Math.min(DAYS_COVER_CAP, sellableQty / movingAverage);

        return new ForecastProductResponse(product.id(), product.name(), movingAverage,
                (int) sellableQty, daysCover,
                reorderSuggestion(product, sellableQty, movingAverage, period));
    }

    /**
     * Saran produksi hanya muncul saat stok sudah DI BAWAH ambang — bukan setiap kali
     * ada penjualan. Peringatan yang selalu tampil berhenti dibaca.
     *
     * <p>Jumlahnya: cukupi kembali sampai ambang, DITAMBAH kebutuhan satu periode ke
     * depan, supaya owner tidak memproduksi lagi minggu depan untuk produk yang sama.</p>
     */
    private ForecastProductResponse.ReorderSuggestion reorderSuggestion(
            ProductClientResponse product, long sellableQty, int movingAverage, int period) {
        int threshold = product.lowStockThreshold();
        if (threshold <= 0 || sellableQty >= threshold) {
            return null;
        }
        long shortfall = threshold - sellableQty;
        long qty = shortfall + (long) movingAverage * period;
        return new ForecastProductResponse.ReorderSuggestion((int) qty,
                urgency(sellableQty, threshold));
    }

    private String urgency(long sellableQty, int threshold) {
        double ratio = (double) sellableQty / threshold;
        if (ratio <= 0.25) {
            return "HIGH";
        }
        return ratio <= 0.6 ? "MEDIUM" : "LOW";
    }
}
