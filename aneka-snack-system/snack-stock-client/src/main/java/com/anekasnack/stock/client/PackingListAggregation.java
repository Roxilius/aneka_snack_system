package com.anekasnack.stock.client;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Pemecah packing list → pergerakan stok, diagregasi per (produk, kondisi).
 *
 * <p><b>Packing list bukan ledger stok.</b> Satu baris {@code items[]} adalah satu
 * kardus/plastik, dan BOLEH ada beberapa baris untuk produk yang sama karena isi kardus
 * memang variatif (DB_SCHEMA: tabel item packing sengaja tanpa
 * {@code UNIQUE(dokumen, produk, kondisi)}). Stok tidak melacak identitas kardus: 2 kardus
 * sanjai berisi 100 dan 78 pcs adalah SATU perpindahan 178 pcs, bukan dua.</p>
 *
 * <p>Ditaruh di sini, bukan di masing-masing service, karena van loading, cargo shipment,
 * dan titip melakukan hal yang persis sama. Tiga salinan berarti tiga peluang salah satu
 * di antaranya lupa menggabungkan, dan gejalanya — ledger yang punya dua baris di mana
 * seharusnya satu — tidak membuat saldo salah, sehingga tidak ada yang menyadarinya.</p>
 *
 * <p>Kelas statis murni: tanpa Spring, tanpa JPA, bisa diuji tanpa konteks apa pun.</p>
 */
public final class PackingListAggregation {

    private PackingListAggregation() {
    }

    /**
     * Gabungkan baris packing list menjadi qty per (produk, kondisi).
     *
     * <p>Urutan hasil mengikuti kemunculan PERTAMA tiap pasangan di masukan
     * ({@link LinkedHashMap}) — bukan demi kebenaran stok, melainkan supaya ledger dan
     * pesan galat terbaca dalam urutan yang sama dengan packing list yang diketik
     * petugas, dan supaya test-nya tidak bergantung pada urutan hash.</p>
     *
     * @throws IllegalArgumentException bila ada baris ber-qty ≤ 0. Validasi bentuk memang
     *                                  tugas DTO ({@code @Positive}), tetapi helper ini
     *                                  juga dipanggil dari jalur non-DTO — dan qty nol
     *                                  yang lolos ke sini menghasilkan movement kosong
     *                                  yang mengotori ledger tanpa memindahkan apa pun.
     */
    public static Map<ProductCondition, Integer> aggregate(Collection<PackingLine> lines) {
        Map<ProductCondition, Integer> byKey = new LinkedHashMap<>();
        for (PackingLine line : lines) {
            if (line.qty() <= 0) {
                throw new IllegalArgumentException(
                        "Baris packing list produk " + line.productId() + " ber-qty " + line.qty()
                                + "; qty wajib > 0");
            }
            byKey.merge(new ProductCondition(line.productId(), line.condition()), line.qty(),
                    Integer::sum);
        }
        return byKey;
    }

    /** Satu baris packing list yang relevan bagi stok — label kemasan & berat tidak ikut. */
    public record PackingLine(UUID productId, StockCondition condition, int qty) {
    }

    /** Kunci agregasi: satu pasangan (produk, kondisi) = satu pergerakan stok. */
    public record ProductCondition(UUID productId, StockCondition condition) {
    }
}
