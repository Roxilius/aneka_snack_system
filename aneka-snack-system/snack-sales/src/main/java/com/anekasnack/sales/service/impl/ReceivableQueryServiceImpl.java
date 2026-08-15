package com.anekasnack.sales.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.sales.model.ReceivableAgingBucket;
import com.anekasnack.sales.model.ReceivableAgingResponse;
import com.anekasnack.sales.model.ReceivableAgingStatus;
import com.anekasnack.sales.model.ReceivableAgingSummary;
import com.anekasnack.sales.model.ReceivableResponse;
import com.anekasnack.sales.repository.ReceivableAgingRow;
import com.anekasnack.sales.repository.ReceivableAgingTotals;
import com.anekasnack.sales.repository.ReceivableRepository;
import com.anekasnack.sales.repository.ReceivableSummary;
import com.anekasnack.sales.service.ReceivableQueryService;
import com.anekasnack.sales.service.support.SalesLabeler;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Sisi baca piutang satu outlet (API_CONTRACT §8.8).
 *
 * <p>Tidak menghitung apa pun sendiri: seluruh aturan piutang — ambang OVERDUE 30 hari,
 * sisa yang tak boleh negatif — hidup di satu SQL {@code ReceivableRepository.summarize}.
 * Menghitung ulang di sini berarti dua tempat yang bisa menjawab berbeda untuk pertanyaan
 * uang yang sama.</p>
 */
@Service
@RequiredArgsConstructor
public class ReceivableQueryServiceImpl implements ReceivableQueryService {

    private final ReceivableRepository receivableRepository;
    private final SalesLabeler labeler;

    @Override
    @Transactional(readOnly = true)
    public ReceivableResponse receivable(UUID outletId) {
        /*
         * Query-nya SELALU mengembalikan satu baris (agregat tanpa GROUP BY), termasuk
         * untuk outlet yang belum pernah bertransaksi — nolnya datang dari SQL, bukan
         * dirakit di sini. Tidak ada cabang "tidak ditemukan": 404 di layar detail outlet
         * terbaca sebagai kegagalan, padahal outlet tanpa transaksi adalah keadaan sah.
         */
        ReceivableSummary summary = receivableRepository.summarize(outletId);
        return new ReceivableResponse(outletId, labeler.outletName(outletId),
                summary.getOutstandingInvoiceCount(), summary.getOutstandingAmount(),
                summary.getOldestDueDate(), summary.getStatus());
    }

    @Override
    @Transactional(readOnly = true)
    public ReceivableAgingPage listAging(UUID outletId, ReceivableAgingStatus status,
                                         LocalDate dueBefore, ReceivableAgingBucket bucket,
                                         Pageable pageable) {
        /*
         * Enum diterjemahkan ke String di SINI, bukan diserahkan ke Hibernate. Kedua
         * query-nya NATIVE, dan yang dibandingkan di sana adalah teks hasil ekspresi
         * CASE (`t."status"`) — bukan kolom ber-@Enumerated yang punya converter. Null
         * tetap null: itulah nilai yang dibaca `CAST(:status AS text) IS NULL` sebagai
         * "saringan ini tidak dipakai".
         */
        String statusName = status == null ? null : status.name();
        String bucketName = bucket == null ? null : bucket.name();

        /*
         * SORT DARI KLIEN SENGAJA DIBUANG — halaman & ukurannya saja yang diteruskan.
         * Urutan "jatuh tempo terlama dulu" sudah ditetapkan di dalam query native
         * (§13.1a), dan Spring Data MENEMPELKAN sort dari Pageable sebagai ORDER BY
         * tambahan di ekor SQL native apa adanya: hasilnya `ORDER BY t."oldestDueDate"
         * ASC NULLS LAST, foo asc` — kolom yang tidak ada di proyeksi akan meledak saat
         * dijalankan, dan kolom yang kebetulan ada justru diam-diam mengubah arti
         * "paling mendesak" per pemanggil. `?sort=` karena itu tidak berefek, bukan
         * ditolak: ia parameter Pageable baku yang selalu ikut terkirim, dan menolaknya
         * berarti 400 untuk permintaan yang tidak salah.
         */
        Pageable unsorted = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize());

        Page<ReceivableAgingRow> page = receivableRepository.searchAging(
                outletId, statusName, dueBefore, bucketName, unsorted);

        /*
         * Pelabelan outlet BATCH untuk seluruh halaman, bukan labeler.outletName(id) per
         * baris: setiap baris di sini adalah outlet yang BERBEDA, jadi versi per-baris
         * persis membentuk N+1 lintas modul yang ingin dicegah SalesLabeler. Kunci null
         * tak mungkin muncul — query menyaring `outlet_id IS NOT NULL` (walk-in tak
         * pernah berutang), sehingga tidak ada `Map.of().get(null)` yang perlu dijaga
         * seperti di jalur invoice.
         */
        Map<UUID, String> outletNames = labeler.outletNames(
                page.getContent().stream().map(ReceivableAgingRow::getOutletId)
                        .collect(Collectors.toSet()));

        /*
         * Rekap dihitung DATABASE atas SELURUH hasil filter, dengan penyaring yang sama
         * persis — bukan dijumlahkan dari `page.getContent()`. Perusahaan dengan 300
         * outlet berpiutang akan melaporkan angka 20 baris pertama saja, dan tak ada yang
         * terlihat salah sebab jumlahnya memang cocok dengan baris yang terlihat.
         * SELALU satu baris, termasuk saat saringannya tidak menyisakan outlet mana pun.
         */
        ReceivableAgingTotals totals = receivableRepository.summarizeAging(
                outletId, statusName, dueBefore, bucketName);

        return new ReceivableAgingPage(
                PageResponses.from(page.map(row ->
                        toAgingResponse(row, outletNames.get(row.getOutletId())))),
                new ReceivableAgingSummary(totals.getOutletCount(), totals.getTotalOutstanding(),
                        totals.getDays0To30(), totals.getDays31To60(),
                        totals.getDays61To90(), totals.getOver90()));
    }

    /**
     * Baris proyeksi native → response.
     *
     * <p>{@code outletName} boleh {@code null} — outlet yang sudah dihapus tetap punya
     * piutang yang harus ditagih, jadi yang hilang cuma labelnya, bukan barisnya.</p>
     *
     * <p>{@code status} di-{@code valueOf} dari teks hasil {@code CASE} di SQL, dan
     * sengaja TIDAK dijaga cabang "tidak dikenal": ketiga nilai yang bisa lahir di sana
     * adalah persis ketiga konstanta {@link ReceivableAgingStatus}. Meredamnya jadi
     * {@code null} hanya akan menyembunyikan SQL yang menyimpang dari enum-nya sampai
     * seseorang melihat badge kosong di layar dan mengira datanya yang rusak.</p>
     */
    private static ReceivableAgingResponse toAgingResponse(ReceivableAgingRow row,
                                                           String outletName) {
        return new ReceivableAgingResponse(row.getOutletId(), outletName,
                row.getOutstandingInvoiceCount(), row.getOutstandingAmount(),
                row.getOldestDueDate(), row.getDaysOverdue(),
                ReceivableAgingStatus.valueOf(row.getStatus()),
                new ReceivableAgingResponse.Buckets(row.getDays0To30(), row.getDays31To60(),
                        row.getDays61To90(), row.getOver90()));
    }
}
