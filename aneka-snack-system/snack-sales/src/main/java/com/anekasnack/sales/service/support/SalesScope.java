package com.anekasnack.sales.service.support;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

/**
 * Penjaga LINGKUP daftar sisi baca penjualan: "salah satu dari sekian parameter ini
 * wajib disebut" (API_CONTRACT §7.5, §8.3).
 *
 * <p>Lahir 14 Agu 2026 saat {@code OutletSalesService} dipecah jadi enam service
 * per-dokumen. Sebelumnya aturannya satu method privat {@code requireScope(outletId,
 * tripId)}; setelah dipecah ia dibutuhkan empat service ({@code InvoiceQueryService},
 * {@code ActivityQueryService}, {@code QuotationQueryService},
 * {@code ReceiptQueryService}) dengan himpunan parameter yang BERBEDA-BEDA — dan empat
 * salinan aturan yang sama adalah empat tempat yang bisa menyimpang sendiri-sendiri.</p>
 *
 * <p><b>Kenapa aturan ini ada sama sekali.</b> Daftar polos tanpa lingkup mengembalikan
 * SELURUH baris se-perusahaan — daftar tak berbatas yang belum ada layarnya (TECH_DEBT
 * T-4), dan biayanya baru terasa setelah data lapangan menumpuk. Yang dilonggarkan sejak
 * 12 Agu 2026 hanyalah keharusan lingkupnya berupa OUTLET: dokumen walk-in ber-{@code
 * outlet_id NULL}, jadi {@code tripId} harus boleh menggantikannya.</p>
 *
 * <p><b>Nama parameter dibawa bersama nilainya, bukan ditulis terpisah di pesan.</b>
 * {@code BusinessException} snack-common hanya membawa code + message tanpa peta field,
 * jadi kalimat galatnya adalah SATU-SATUNYA petunjuk yang sampai ke pemanggil — pesan
 * yang menyebut parameter yang tidak diterima endpoint itu menyesatkan lebih jauh
 * daripada tidak menjelaskan apa-apa. Memasangkan nama ke nilainya lewat {@link Param}
 * membuat keduanya mustahil menyimpang saat sebuah endpoint kelak menambah lingkup
 * baru.</p>
 *
 * <p>Yang TIDAK memakainya: {@code FocQueryService}. FOC adalah LAPORAN se-perusahaan
 * (UC-O-22), bukan lensa per-outlet/per-trip — lihat javadoc-nya.</p>
 */
public final class SalesScope {

    private SalesScope() {
    }

    /** Satu kandidat lingkup: nama parameter seperti yang diterima endpoint + nilainya. */
    public record Param(String name, UUID value) {
    }

    /** Gula supaya pemanggilnya terbaca sebagai daftar parameter, bukan konstruksi objek. */
    public static Param param(String name, UUID value) {
        return new Param(name, value);
    }

    /**
     * Menuntut SALAH SATU {@code params} terisi; bila semuanya null,
     * {@code VALIDATION_FAILED} ber-pesan yang menyebut seluruh nama parameternya.
     */
    public static void requireAny(Param... params) {
        for (Param param : params) {
            if (param.value() != null) {
                return;
            }
        }
        throw new BusinessException(ErrorCode.VALIDATION_FAILED, "Sebutkan " + names(params));
    }

    /** "outletId atau tripId" untuk dua, "a, b, atau c" untuk tiga ke atas. */
    private static String names(Param[] params) {
        List<String> names = Arrays.stream(params).map(Param::name).toList();
        if (names.size() == 1) {
            return names.getFirst();
        }
        if (names.size() == 2) {
            return names.getFirst() + " atau " + names.get(1);
        }
        return String.join(", ", names.subList(0, names.size() - 1))
                + ", atau " + names.getLast();
    }
}
