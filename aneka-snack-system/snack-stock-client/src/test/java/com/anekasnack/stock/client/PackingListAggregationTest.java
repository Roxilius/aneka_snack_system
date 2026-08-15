package com.anekasnack.stock.client;

import com.anekasnack.stock.client.PackingListAggregation.PackingLine;
import com.anekasnack.stock.client.PackingListAggregation.ProductCondition;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Jebakan #7: packing list ≠ ledger stok — baris kemasan digabung per (produk, kondisi). */
class PackingListAggregationTest {

    private static final UUID SANJAI = UUID.randomUUID();
    private static final UUID KERIPIK = UUID.randomUUID();

    @Test
    @DisplayName("dua kardus produk & kondisi sama menjadi SATU baris berjumlah total")
    void duaKardusProdukSamaDigabung() {
        Map<ProductCondition, Integer> hasil = PackingListAggregation.aggregate(List.of(
                new PackingLine(SANJAI, StockCondition.GOOD, 100),
                new PackingLine(SANJAI, StockCondition.GOOD, 78)));

        assertThat(hasil).containsExactly(
                Map.entry(new ProductCondition(SANJAI, StockCondition.GOOD), 178));
    }

    @Test
    @DisplayName("produk sama tapi kondisi berbeda TIDAK digabung — saldonya memang terpisah")
    void kondisiBerbedaTetapTerpisah() {
        Map<ProductCondition, Integer> hasil = PackingListAggregation.aggregate(List.of(
                new PackingLine(SANJAI, StockCondition.GOOD, 100),
                new PackingLine(SANJAI, StockCondition.OBBF, 20)));

        assertThat(hasil).hasSize(2)
                .containsEntry(new ProductCondition(SANJAI, StockCondition.GOOD), 100)
                .containsEntry(new ProductCondition(SANJAI, StockCondition.OBBF), 20);
    }

    @Test
    @DisplayName("urutan hasil mengikuti kemunculan pertama, bukan urutan hash")
    void urutanMengikutiKemunculanPertama() {
        Map<ProductCondition, Integer> hasil = PackingListAggregation.aggregate(List.of(
                new PackingLine(KERIPIK, StockCondition.GOOD, 5),
                new PackingLine(SANJAI, StockCondition.GOOD, 10),
                new PackingLine(KERIPIK, StockCondition.GOOD, 7)));

        assertThat(hasil.keySet()).containsExactly(
                new ProductCondition(KERIPIK, StockCondition.GOOD),
                new ProductCondition(SANJAI, StockCondition.GOOD));
        assertThat(hasil).containsEntry(new ProductCondition(KERIPIK, StockCondition.GOOD), 12);
    }

    @Test
    @DisplayName("packing list kosong menghasilkan nol pergerakan, bukan galat")
    void listKosongTidakMenghasilkanApaPun() {
        assertThat(PackingListAggregation.aggregate(List.of())).isEmpty();
    }

    @Test
    @DisplayName("qty nol/negatif ditolak — movement kosong hanya mengotori ledger")
    void qtyTidakPositifDitolak() {
        assertThatThrownBy(() -> PackingListAggregation.aggregate(List.of(
                new PackingLine(SANJAI, StockCondition.GOOD, 0))))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining(SANJAI.toString());

        assertThatThrownBy(() -> PackingListAggregation.aggregate(List.of(
                new PackingLine(SANJAI, StockCondition.GOOD, -5))))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
