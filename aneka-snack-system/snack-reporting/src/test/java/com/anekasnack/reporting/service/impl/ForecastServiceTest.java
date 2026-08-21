package com.anekasnack.reporting.service.impl;

import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.reporting.model.ForecastProductResponse;
import com.anekasnack.stock.client.StockForecastClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Matematika forecast (API_CONTRACT §14.4). Ini satu-satunya tempat angka "saran produksi"
 * lahir, dan angka itu yang dipakai owner memutuskan berapa banyak yang diproduksi —
 * jadi setiap pembulatan dan setiap ambang dikunci di sini, bukan diyakini lewat layar.
 */
@ExtendWith(MockitoExtension.class)
class ForecastServiceTest {

    @Mock
    private ProductClient productClient;
    @Mock
    private StockForecastClient stockClient;

    @InjectMocks
    private ForecastServiceImpl forecastService;

    private UUID karakId;
    private ProductClientResponse karak;

    @BeforeEach
    void setUp() {
        karakId = UUID.randomUUID();
        karak = new ProductClientResponse(karakId, "KKL-200G", "Karak Kaliang 200g", null, 15000L, "pcs", true, 30);
    }

    private void stubStock(long sellable, long outflow) {
        when(stockClient.sellableQtyByProduct(any())).thenReturn(Map.of(karakId, sellable));
        when(stockClient.outflowQtyByProduct(any(), any())).thenReturn(Map.of(karakId, outflow));
    }

    private ForecastProductResponse forecastKarak() {
        when(productClient.getProduct(karakId)).thenReturn(Optional.of(karak));
        return forecastService.forecastProducts(30, karakId).getFirst();
    }

    @Test
    void rataRataJualDihitungDariArusKeluarDibagiPeriode() {
        stubStock(12, 1050); // 1050 keluar dalam 30 hari

        ForecastProductResponse result = forecastKarak();

        assertThat(result.movingAverage30()).isEqualTo(35);
        assertThat(result.currentStock()).isEqualTo(12);
        assertThat(result.productName()).isEqualTo("Karak Kaliang 200g");
    }

    /**
     * Pembulatan KE ATAS, bukan ke bawah. Rata-rata 0,4/hari yang dibulatkan jadi 0 akan
     * membuat estimatedDaysCover tak terhingga, dan produk yang benar-benar bergerak
     * terbaca "aman selamanya" — persis kesalahan yang paling mahal di layar ini.
     */
    @Test
    void rataRataPecahanDibulatkanKeAtasAgarTidakTerbacaNol() {
        stubStock(100, 12); // 12/30 hari = 0,4

        assertThat(forecastKarak().movingAverage30()).isEqualTo(1);
    }

    @Test
    void perkiraanCukupHariDihitungDariStokDibagiRataRata() {
        stubStock(120, 900); // rata-rata 30/hari → 4 hari

        assertThat(forecastKarak().estimatedDaysCover()).isEqualTo(4);
    }

    /** Stok di bawah rata-rata sehari → 0 hari, yang dibaca layar sebagai "habis hari ini". */
    @Test
    void stokDiBawahRataRataSehariMenghasilkanNolHari() {
        stubStock(12, 1050);

        assertThat(forecastKarak().estimatedDaysCover()).isZero();
    }

    /** Produk yang tak pernah keluar tidak boleh membagi dengan nol. */
    @Test
    void tanpaArusKeluarSamaSekaliTidakMembagiNol() {
        stubStock(50, 0);

        ForecastProductResponse result = forecastKarak();

        assertThat(result.movingAverage30()).isZero();
        assertThat(result.estimatedDaysCover()).isEqualTo(999);
        // Stok 50 di atas ambang 30 → tidak ada yang perlu ditindak.
        assertThat(result.reorderSuggestion()).isNull();
    }

    @Test
    void stokAmanTidakMemberiSaranProduksi() {
        stubStock(100, 900);

        assertThat(forecastKarak().reorderSuggestion()).isNull();
    }

    /**
     * Saran = kekurangan sampai ambang + kebutuhan satu periode ke depan, supaya owner
     * tidak memproduksi lagi minggu depan untuk produk yang sama.
     */
    @Test
    void saranProduksiMenutupKekuranganDanKebutuhanSatuPeriode() {
        stubStock(12, 1050); // ambang 30, kurang 18; rata-rata 35/hari × 30 hari

        ForecastProductResponse.ReorderSuggestion saran = forecastKarak().reorderSuggestion();

        assertThat(saran).isNotNull();
        assertThat(saran.qty()).isEqualTo(18 + 35 * 30);
    }

    @Test
    void urgensiNaikSeiringStokMenipis() {
        stubStock(6, 900); // 6/30 = 20% → HIGH
        assertThat(forecastKarak().reorderSuggestion().urgency()).isEqualTo("HIGH");
    }

    @Test
    void urgensiMediumSaatStokSetengahAmbang() {
        stubStock(15, 900); // 15/30 = 50% → MEDIUM
        assertThat(forecastKarak().reorderSuggestion().urgency()).isEqualTo("MEDIUM");
    }

    @Test
    void urgensiLowSaatStokMendekatiAmbang() {
        stubStock(24, 900); // 24/30 = 80% → LOW
        assertThat(forecastKarak().reorderSuggestion().urgency()).isEqualTo("LOW");
    }

    /** Ambang 0 berarti produk sengaja tidak dipantau — bukan "selalu perlu diproduksi". */
    @Test
    void ambangNolTidakPernahMemberiSaran() {
        when(productClient.getProduct(karakId)).thenReturn(Optional.of(
                new ProductClientResponse(karakId, "KKL-200G", "Karak Kaliang 200g", null, 15000L, "pcs", true, 0)));
        stubStock(0, 900);

        assertThat(forecastService.forecastProducts(30, karakId).getFirst().reorderSuggestion())
                .isNull();
    }

    /** Produk tanpa satu pun baris stok = nol, bukan kegagalan. */
    @Test
    void produkTanpaBarisStokDianggapNol() {
        when(productClient.getProduct(karakId)).thenReturn(Optional.of(karak));
        when(stockClient.sellableQtyByProduct(any())).thenReturn(Map.of());
        when(stockClient.outflowQtyByProduct(any(), any())).thenReturn(Map.of());

        assertThat(forecastService.forecastProducts(30, karakId).getFirst().currentStock()).isZero();
    }

    @Test
    void produkTakDikenalMengembalikanDaftarKosongTanpaMenyentuhStok() {
        when(productClient.getProduct(karakId)).thenReturn(Optional.empty());

        assertThat(forecastService.forecastProducts(30, karakId)).isEmpty();
        verify(stockClient, never()).sellableQtyByProduct(any());
    }

    /** Tanpa filter produk: seluruh katalog aktif, diurutkan paling mendesak dulu. */
    @Test
    void tanpaFilterMengurutkanYangPalingCepatHabisDiAtas() {
        UUID sanjaiId = UUID.randomUUID();
        ProductClientResponse sanjai =
                new ProductClientResponse(sanjaiId, "KSB-100G", "Keripik Sanjai", null, 12000L, "pcs", true, 50);
        when(productClient.listActiveProducts()).thenReturn(List.of(sanjai, karak));
        when(stockClient.sellableQtyByProduct(any()))
                .thenReturn(Map.of(sanjaiId, 300L, karakId, 12L));
        when(stockClient.outflowQtyByProduct(any(), any()))
                .thenReturn(Map.of(sanjaiId, 300L, karakId, 1050L));

        List<ForecastProductResponse> result = forecastService.forecastProducts(30, null);

        assertThat(result).extracting(ForecastProductResponse::productId)
                .containsExactly(karakId, sanjaiId);
    }

    /** Periode ikut menggeser tanggal awal yang diminta ke modul stok. */
    @Test
    void periodeMenentukanRentangYangDimintaKeStok() {
        when(productClient.getProduct(karakId)).thenReturn(Optional.of(karak));
        when(stockClient.sellableQtyByProduct(any())).thenReturn(Map.of(karakId, 12L));
        when(stockClient.outflowQtyByProduct(any(), any())).thenReturn(Map.of(karakId, 900L));

        forecastService.forecastProducts(90, karakId);

        verify(stockClient).outflowQtyByProduct(any(), eq(LocalDate.now().minusDays(90)));
    }
}
