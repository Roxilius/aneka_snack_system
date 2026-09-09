package com.anekasnack.sales.service.impl;

import com.anekasnack.sales.client.AgingExportRow;
import com.anekasnack.sales.client.AgingExportTotals;
import com.anekasnack.sales.client.FocExportRow;
import com.anekasnack.sales.client.FocExportTotals;
import com.anekasnack.sales.client.FocReasonTotalRow;
import com.anekasnack.sales.client.InvoiceExportRow;
import com.anekasnack.sales.client.ReceiptExportRow;
import com.anekasnack.sales.client.SalesExportTotals;
import com.anekasnack.sales.client.UserDocumentExportRow;
import com.anekasnack.sales.entity.FocReason;
import com.anekasnack.sales.entity.FocTransaction;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.Receipt;
import com.anekasnack.sales.repository.FocExportTotal;
import com.anekasnack.sales.repository.FocTransactionRepository;
import com.anekasnack.sales.repository.InvoiceExportTotal;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.ReceiptExportTotal;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.repository.ReceivableAgingRow;
import com.anekasnack.sales.repository.ReceivableAgingTotals;
import com.anekasnack.sales.repository.ReceivableRepository;
import com.anekasnack.sales.service.SalesExportQueryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/**
 * Sisi baca penjualan untuk ekspor laporan (kontrak {@code SalesExportClient}).
 *
 * <p>Ditaruh di modul PEMILIK datanya dan hanya membaca tabelnya sendiri — modul reporting
 * memanggil interface-nya, bukan menjoin {@code sales.invoices} lewat view, supaya laporan
 * tetap benar bila kelak penjualan pindah ke schema atau service tersendiri.</p>
 *
 * <p><b>Rumus ember umur piutang TIDAK ditulis ulang di sini.</b> Aging memakai
 * {@code ReceivableRepository.searchAging}/{@code summarizeAging} yang SAMA dengan
 * {@code GET /receivables/aging} — satu rumus, satu tempat. Menyalinnya ke query ekspor
 * berarti dua definisi "umur piutang" yang bisa menyimpang sendiri-sendiri, dan yang
 * menyimpang adalah angka yang dibacakan ke akuntan.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SalesExportQueryServiceImpl implements SalesExportQueryService {

    private final InvoiceRepository invoiceRepository;
    private final ReceiptRepository receiptRepository;
    private final ReceivableRepository receivableRepository;
    private final FocTransactionRepository focRepository;

    // ── Laporan Penjualan ───────────────────────────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public List<InvoiceExportRow> invoices(Instant from, Instant to, UUID outletId,
                                           Collection<String> statuses, int maxRows) {
        // maxRows + 1: pemanggil membedakan hasil yang PAS dari yang TERPOTONG, dan hanya
        // bisa melakukannya bila menerima satu baris lebih banyak daripada batasnya.
        return invoiceRepository
                .searchForExport(utc(from), utc(to), outletId, toStatuses(statuses),
                        PageRequest.of(0, maxRows + 1))
                .stream()
                .map(SalesExportQueryServiceImpl::toInvoiceRow)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReceiptExportRow> receipts(Instant from, Instant to, UUID outletId, int maxRows) {
        return receiptRepository
                .searchForExport(utc(from), utc(to), outletId, PageRequest.of(0, maxRows + 1))
                .stream()
                .map(SalesExportQueryServiceImpl::toReceiptRow)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public SalesExportTotals salesTotals(Instant from, Instant to, UUID outletId,
                                         Collection<String> statuses) {
        InvoiceExportTotal inv = invoiceRepository.sumForExport(
                utc(from), utc(to), outletId, toStatuses(statuses));
        ReceiptExportTotal rec = receiptRepository.sumForExport(utc(from), utc(to), outletId);
        if (inv == null && rec == null) {
            return SalesExportTotals.empty();
        }
        long invoiced = inv == null ? 0 : inv.totalInvoiced();
        long paid = inv == null ? 0 : inv.totalPaid();
        return new SalesExportTotals(
                inv == null ? 0 : inv.invoiceCount(),
                invoiced,
                paid,
                // Sisa tagihan diturunkan di SATU tempat dari dua angka yang datang dari
                // query yang sama — kolom ketiga di SQL memberi peluang ketiganya tak lagi
                // konsisten bila salah satu `sum`-nya kelak disaring berbeda.
                invoiced - paid,
                rec == null ? 0 : rec.receiptCount(),
                rec == null ? 0 : rec.totalCash(),
                rec == null ? 0 : rec.totalTransfer());
    }

    // ── Aging Piutang ───────────────────────────────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public List<AgingExportRow> receivableAging(LocalDate asOf, UUID outletId, int maxRows) {
        // searchAgingAsOf, BUKAN searchAging yang melayani layar /owner/receivables: yang di
        // sana membaca `invoices.paid_amount` (keadaan hari ini), yang di sini menjumlahkan
        // alokasi kuitansi sampai `asOf` saja. Keduanya sengaja berdampingan — lihat catatan
        // lengkapnya di ReceivableRepository.searchAgingAsOf.
        //
        // maxRows + 1 supaya pemanggil bisa membedakan hasil yang PAS dari yang TERPOTONG.
        return receivableRepository.searchAgingAsOf(asOf, outletId, maxRows + 1)
                .stream()
                .map(SalesExportQueryServiceImpl::toAgingRow)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public AgingExportTotals agingTotals(LocalDate asOf, UUID outletId) {
        ReceivableAgingTotals t = receivableRepository.summarizeAgingAsOf(asOf, outletId);
        if (t == null) {
            return AgingExportTotals.empty();
        }
        return new AgingExportTotals(t.getOutletCount(), t.getTotalOutstanding(),
                t.getDays0To30(), t.getDays31To60(), t.getDays61To90(), t.getOver90());
    }

    // ── FOC ─────────────────────────────────────────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public List<FocExportRow> focTransactions(Instant from, Instant to, UUID outletId,
                                              String reason, int maxRows) {
        return focRepository
                .searchForExport(utc(from), utc(to), outletId, toReason(reason),
                        PageRequest.of(0, maxRows + 1))
                .stream()
                .map(SalesExportQueryServiceImpl::toFocRow)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public FocExportTotals focTotals(Instant from, Instant to, UUID outletId, String reason) {
        FocReason parsed = toReason(reason);
        FocExportTotal t = focRepository.sumForExport(utc(from), utc(to), outletId, parsed);
        List<FocReasonTotalRow> byReason = focRepository
                .sumByReasonForExport(utc(from), utc(to), outletId, parsed)
                .stream()
                .map(r -> new FocReasonTotalRow(r.reason().name(), r.totalValue(),
                        r.transactionCount()))
                .toList();
        if (t == null) {
            return FocExportTotals.empty();
        }
        return new FocExportTotals(t.transactionCount(), t.totalValue(),
                t.canceledCount(), t.canceledValue(), byReason);
    }

    // ── Aktivitas Operasional (sisi transaksi) ──────────────────────────────

    /**
     * {@inheritDoc}
     *
     * <p>Tiga query, lalu digabung dan diurutkan DI SINI menurut waktu kejadian. Bentuk itu
     * disengaja: yang dijawab laporan aktivitas adalah "apa saja yang dikerjakan orang ini,
     * berurutan", dan tiga daftar terpisah menuntut pembacanya menggabungkan sendiri tiga
     * garis waktu — pekerjaan yang justru diserahkan kepada berkas ini.</p>
     *
     * <p>Penggabungannya di memori, bukan lewat {@code UNION} di SQL: ketiga tabel punya
     * kolom yang berbeda-beda, dan {@code UNION} menuntut keduanya diratakan lebih dulu
     * menjadi daftar kolom yang sama panjang — bentuk yang harus disunting setiap kali salah
     * satu tabelnya bertambah kolom. Batas {@code maxRows} tetap ditegakkan per query
     * SEBELUM penggabungan, jadi yang masuk memori tak pernah lebih dari tiga kali batasnya.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public List<UserDocumentExportRow> documentsByUser(Instant from, Instant to, UUID userId,
                                                       int maxRows) {
        // userId null mengembalikan daftar KOSONG, bukan seluruh pengguna: laporan aktivitas
        // selalu tentang seseorang, dan parameter yang tertinggal kosong akan menerbitkan
        // berkas ribuan baris atas nama orang yang salah — kekeliruan yang tidak menerbitkan
        // galat, hanya laporan yang salah tentang orang.
        if (userId == null) {
            return List.of();
        }
        LocalDateTime f = utc(from);
        LocalDateTime t = utc(to);
        PageRequest limit = PageRequest.of(0, maxRows + 1);

        List<UserDocumentExportRow> rows = new ArrayList<>();
        for (Invoice i : invoiceRepository.searchForExport(f, t, null, null, limit)) {
            if (userId.equals(i.getCreatedByUserId())) {
                rows.add(new UserDocumentExportRow(i.getId(), "INVOICE", i.getDocNo(),
                        i.getOutletId(), i.getTripId(), i.getTotalAmount(),
                        i.getStatus().name(), instant(i.getIssuedAt()), i.getCreatedTz()));
            }
        }
        for (Receipt r : receiptRepository.searchForExport(f, t, null, limit)) {
            if (userId.equals(r.getReceivedByUserId())) {
                rows.add(new UserDocumentExportRow(r.getId(), "RECEIPT", r.getDocNo(),
                        r.getOutletId(), r.getTripId(), r.getTotalAmount(),
                        r.getStatus().name(), instant(r.getReceivedAt()), r.getCreatedTz()));
            }
        }
        for (FocTransaction c : focRepository.searchForExport(f, t, null, null, limit)) {
            if (userId.equals(c.getGivenByUserId())) {
                rows.add(new UserDocumentExportRow(c.getId(), "FOC", c.getDocNo(),
                        c.getOutletId(), c.getTripId(), c.getTotalValue(),
                        c.getCanceledAt() == null ? "ACTIVE" : "CANCELED",
                        instant(c.getGivenAt()), c.getCreatedTz()));
            }
        }
        rows.sort(Comparator.comparing(UserDocumentExportRow::occurredAt));
        return rows;
    }

    // ── Pemetaan ────────────────────────────────────────────────────────────

    private static InvoiceExportRow toInvoiceRow(Invoice i) {
        long outstanding = i.getTotalAmount() - i.getPaidAmount();
        return new InvoiceExportRow(i.getId(), i.getDocNo(), i.getOutletId(), i.getTripId(),
                i.getTotalAmount(), i.getPaidAmount(), outstanding, i.getStatus().name(),
                instant(i.getIssuedAt()), i.getDueDate(), i.getCreatedByUserId(),
                i.getCreatedTz());
    }

    private static ReceiptExportRow toReceiptRow(Receipt r) {
        return new ReceiptExportRow(r.getId(), r.getDocNo(), r.getOutletId(), r.getTripId(),
                r.getTotalAmount(), r.getCashAmount(), r.getTransferAmount(),
                r.getTransferRef(), r.getStatus().name(), instant(r.getReceivedAt()),
                instant(r.getVoidedAt()), r.getReceivedByUserId(), r.getCreatedTz());
    }

    private static FocExportRow toFocRow(FocTransaction f) {
        return new FocExportRow(f.getId(), f.getDocNo(), f.getOutletId(), f.getTripId(),
                f.getRecipientName(), f.getReason().name(), f.getTotalValue(), f.getNotes(),
                instant(f.getGivenAt()), instant(f.getCanceledAt()), f.getGivenByUserId(),
                f.getCreatedTz());
    }

    private static AgingExportRow toAgingRow(ReceivableAgingRow r) {
        return new AgingExportRow(r.getOutletId(), r.getOutstandingInvoiceCount(),
                r.getOutstandingAmount(), r.getOldestDueDate(), r.getDaysOverdue(),
                r.getStatus(), r.getDays0To30(), r.getDays31To60(), r.getDays61To90(),
                r.getOver90());
    }

    /**
     * Kumpulan KOSONG dipetakan ke {@code null}, bukan diteruskan apa adanya: {@code in ()}
     * atas koleksi kosong bukan SQL yang sah di PostgreSQL, dan kontrak sudah menyatakan
     * kosong berarti SEMUA status.
     *
     * <p>Nilai yang tak dikenali DIABAIKAN, tidak melempar. Saringan status datang dari URL
     * yang bisa disunting siapa saja, dan menggagalkan job ekspor karena satu string asing
     * berarti owner menunggu berkas yang tak akan pernah datang untuk kesalahan ketik yang
     * tak dilihatnya. Aturan yang sama dengan {@code parsePerformanceQuery} di layar:
     * nilai tak dikenal dibuang, tidak diteruskan.</p>
     */
    private static Collection<InvoiceStatus> toStatuses(Collection<String> statuses) {
        if (statuses == null || statuses.isEmpty()) {
            return null;
        }
        List<InvoiceStatus> parsed = new ArrayList<>();
        for (String s : statuses) {
            try {
                parsed.add(InvoiceStatus.valueOf(s));
            } catch (IllegalArgumentException e) {
                log.warn("Saringan status invoice tak dikenal pada ekspor, diabaikan: {}", s);
            }
        }
        return parsed.isEmpty() ? null : parsed;
    }

    private static FocReason toReason(String reason) {
        if (reason == null || reason.isBlank()) {
            return null;
        }
        try {
            return FocReason.valueOf(reason);
        } catch (IllegalArgumentException e) {
            log.warn("Saringan alasan FOC tak dikenal pada ekspor, diabaikan: {}", reason);
            return null;
        }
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
