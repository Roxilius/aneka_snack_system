package com.anekasnack.sales.service.support;

import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.Receipt;
import com.anekasnack.sales.entity.ReceiptEvidence;
import com.anekasnack.sales.entity.ReceiptInvoiceAllocation;
import com.anekasnack.sales.model.ReceiptResponse;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Perakitan {@link ReceiptResponse} — dipakai jalur BACA maupun jalur TULIS kuitansi.
 *
 * <p>Dipindahkan ke sini 15 Agu 2026 saat {@code POST /receipts/office} dan
 * {@code POST /receipts/{id}/void} dibuka. Sebelumnya ia method privat di
 * {@code ReceiptQueryServiceImpl}, dan itu cukup selama hanya ada satu pembaca.
 * Begitu ada jalur kedua yang harus membalas bentuk yang SAMA, menyalinnya berarti dua
 * definisi "kuitansi terlihat seperti apa" yang bisa menyimpang diam-diam — dan yang
 * paling mudah menyimpang justru bagian yang paling penting: {@code allocations}, yakni
 * ke mana uangnya pergi.</p>
 *
 * <p>Kelas ini TIDAK memanggil repository maupun {@code -Client} apa pun. Seluruh bahan
 * (nama outlet, nama pengguna, invoice yang dialokasi) diserahkan pemanggil sebagai peta
 * yang sudah diambil BATCH; menariknya sendiri di sini akan menyembunyikan N+1 di balik
 * pemanggilan yang terlihat seperti pemetaan biasa.</p>
 */
public final class ReceiptAssembler {

    private ReceiptAssembler() {
    }

    /**
     * @param outletName sudah diterjemahkan pemanggil; {@code null} bila walk-in ATAU bila
     *                   outletnya sudah dihapus — dokumennya tetap terbaca, yang hilang
     *                   hanya labelnya.
     * @param userNames  peta id→nama yang memuat penerima uang DAN pembatal kuitansi.
     * @param invoices   invoice yang disentuh {@code allocations}, id→entity. Invoice yang
     *                   tak ada di peta tetap menghasilkan baris alokasi beralamat id:
     *                   uang yang sudah dialokasikan tidak boleh hilang dari kuitansi hanya
     *                   karena labelnya tak terbaca.
     */
    public static ReceiptResponse toResponse(Receipt receipt, String outletName,
                                             Map<UUID, String> userNames,
                                             Map<UUID, Invoice> invoices,
                                             List<ReceiptInvoiceAllocation> allocations,
                                             List<ReceiptEvidence> evidences) {
        List<ReceiptResponse.Allocation> allocationRows = allocations.stream()
                .map(allocation -> {
                    Invoice invoice = invoices.get(allocation.getInvoice().getId());
                    return new ReceiptResponse.Allocation(
                            allocation.getInvoice().getId(),
                            invoice == null ? null : invoice.getDocNo(),
                            allocation.getAllocatedAmount(),
                            invoice == null ? null : invoice.getStatus());
                })
                .toList();

        return new ReceiptResponse(
                receipt.getId(), receipt.getDocNo(),
                receipt.getOutletId(), outletName,
                receipt.getTripId(),
                // `getActivity()` LAZY, jadi hanya id-nya yang disentuh — proxy Hibernate
                // menjawab `getId()` tanpa satu pun SELECT tambahan. Memanggil field lain
                // di sini akan menghidupkan proxy itu satu kali PER BARIS di jalur daftar.
                receipt.getActivity() == null ? null : receipt.getActivity().getId(),
                receipt.isWalkIn(),
                receipt.getTotalAmount(), receipt.getCashAmount(), receipt.getTransferAmount(),
                receipt.getTransferRef(), receipt.getNotes(),
                receipt.getReceivedAt(), receipt.getReceivedByUserId(),
                // `received_by_user_id` NOT NULL di V011, jadi cabang null-nya tak
                // terjangkau hari ini; penjaganya menjaga jalur BACA tetap hidup andai
                // kolom itu dilonggarkan — peta pelabelan berbentuk `Map.of()` saat
                // himpunan id-nya kosong, dan `Map.of().get(null)` melempar NPE.
                receipt.getReceivedByUserId() == null ? null
                        : userNames.get(receipt.getReceivedByUserId()),
                receipt.getStatus(), receipt.getVoidedAt(),
                // Di sini penjaganya BUKAN pencegahan: `voided_by_user_id` memang nullable
                // (terisi hanya pada kuitansi VOID), jadi cabang ini yang berjalan pada
                // hampir setiap baris.
                receipt.getVoidedByUserId() == null ? null
                        : userNames.get(receipt.getVoidedByUserId()),
                receipt.getVoidReason(),
                allocationRows,
                evidences.stream().map(ReceiptEvidence::getEvidenceUrl).toList(),
                receipt.getCreatedTz());
    }
}
