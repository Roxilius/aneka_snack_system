package com.anekasnack.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Bukti terima pembayaran (doc_no OR-MMyy-NNNNNN); kombinasi cash + transfer,
 * CHECK: cash_amount + transfer_amount = total_amount, transfer wajib ber-ref.
 */
@Entity
@Table(name = "receipts", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class Receipt {

    /**
     * Id dokumen, DITETAPKAN service — bukan {@code @GeneratedValue}.
     *
     * <p>{@code @GeneratedValue} DILEPAS 25 Agu 2026, dan ketiadaannya bukan kosmetik.
     * Dokumen ini boleh lahir OFFLINE dan membawa UUID buatan perangkat (J8, §3.1a), jadi
     * id-nya sudah terisi saat {@code save()} dipanggil. Spring Data melihat id tidak null,
     * menyimpulkan entity ini DETACHED, lalu memanggil {@code merge()} — dan pada identifier
     * ber-{@code @GeneratedValue}, Hibernate memperlakukan id yang ada sebagai janji bahwa
     * barisnya ADA di database. Barisnya belum ada, maka yang terbit adalah
     * {@code StaleObjectStateException} ("Row was already updated or deleted by another
     * transaction") — 500 tanpa keterangan, pada dokumen yang sama sekali baru.</p>
     *
     * <p>Dengan identifier ASSIGNED, {@code merge()} yang tak menemukan barisnya jatuh
     * kembali ke penyisipan — persis yang dimaksud. Konsekuensinya: SETIAP jalur yang membuat
     * dokumen ini WAJIB menetapkan id-nya sendiri; id null tidak lagi diisi siapa pun.</p>
     *
     * <p>Pola yang sama sudah dipakai {@code Activity}, {@code Quotation}, dan
     * {@code Invoice} sejak 21 Agu 2026.</p>
     */
    @Id
    private UUID id;

    @Column(name = "doc_no", nullable = false, length = 20)
    private String docNo;

    /** FK lintas modul ke outlets(id) — UUID polos; null bila walk-in. */
    @Column(name = "outlet_id")
    private UUID outletId;

    /**
     * Kunjungan yang menaungi penerimaan ini (J12, 24 Agu 2026) — <b>null pada dua jalur
     * yang sah</b>, bukan data yang kurang lengkap.
     *
     * <p>Terisi bila sales menagih DI DALAM kunjungan (langkah 5 alur outlet). Kosong bila
     * ia menagih lewat menu pembayaran di luar kunjungan — menyapu piutang lama tanpa
     * singgah resmi — dan kosong pula pada kuitansi KANTOR ({@code /receipts/office}), yang
     * bahkan tak punya trip.</p>
     *
     * <p>Relasi entity, bukan UUID polos: {@code activities} hidup di modul yang sama, dan
     * FK-nya memang berdiri di DDL. Yang dilepas hanya FK LINTAS modul.</p>
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_id")
    private Activity activity;

    /**
     * FK lintas modul ke trips(id) — UUID polos. <b>NULL berarti "tidak lahir dari
     * trip"</b>: pembayaran yang ditransfer outlet ke rekening owner lalu dicatat owner di
     * kantor ({@code POST /receipts/office}, API_CONTRACT §8.5a). Bukan data yang kurang
     * lengkap — penerimaan itu memang tak pernah menyentuh satu pun trip.
     *
     * <p>Rekonsiliasi setoran trip tidak perlu penjaga tambahan untuk baris ini:
     * {@code ReceiptRepository.sumByTrips} menyaring {@code r.tripId in :tripIds}, dan
     * NULL tak pernah cocok dengan {@code IN} apa pun. Yang harus ingat sendiri adalah
     * KPI kas — lihat {@code sumCashAmount}.</p>
     */
    @Column(name = "trip_id")
    private UUID tripId;

    @Column(name = "is_walk_in", nullable = false)
    private boolean isWalkIn = false;

    @Column(name = "total_amount", nullable = false)
    private Long totalAmount;

    @Column(name = "cash_amount", nullable = false)
    private Long cashAmount = 0L;

    @Column(name = "transfer_amount", nullable = false)
    private Long transferAmount = 0L;

    /** Nomor referensi transfer/QRIS; wajib bila transfer_amount > 0. */
    @Column(name = "transfer_ref", length = 100)
    private String transferRef;

    @Column(name = "notes")
    private String notes;

    @Column(name = "received_by_user_id", nullable = false)
    private UUID receivedByUserId;

    @Column(name = "received_at", nullable = false)
    private LocalDateTime receivedAt = LocalDateTime.now();

    /**
     * Pembatalan penerimaan yang salah dicatat. Void membalik SELURUH alokasinya
     * (bukan sepotong): satu receipt bisa melunasi invoice dari beberapa kunjungan dan
     * beberapa trip, sehingga membatalkan sebagian akan menyisakan {@code totalAmount}
     * yang lebih besar daripada jumlah alokasinya — uang yang fisiknya ada tapi tidak
     * tercatat menempel ke mana pun.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private ReceiptStatus status = ReceiptStatus.ACTIVE;

    @Column(name = "voided_at")
    private LocalDateTime voidedAt;

    @Column(name = "voided_by_user_id")
    private UUID voidedByUserId;

    /** WAJIB terisi bila status VOID (ditegakkan CHECK di DDL, bukan hanya di service). */
    @Column(name = "void_reason")
    private String voidReason;

    /**
     * Zona (id IANA, mis. {@code Asia/Makassar}) tempat penerimaan ini DICATAT — dikirim
     * klien. {@code receivedAt} tetap UTC; ini semata cara menampilkan ulang momen yang
     * sama dengan jam dinding sales — jam yang tercetak di kuitansi pelanggan. Zona
     * PEMBUATAN, bukan zona pembatalan: void bisa dilakukan owner dari tempat lain.
     */
    @Column(name = "created_tz", nullable = false, length = 64)
    private String createdTz;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
