package com.anekasnack.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
 * Tukar barang (swap) atas barang yang SUDAH TERTAGIH — 1:1, nol uang, foto wajib, invoice
 * asal tak berubah (API_CONTRACT §11.5, DB_SCHEMA §3.12.4).
 *
 * <p><b>Dua sumbernya</b> (29 Agu 2026), dan keduanya bertemu di satu titik: barang yang
 * uangnya sudah masuk. Yang pertama retur penjualan langsung; yang kedua KELEBIHAN retur
 * konsinyasi — barang yang di kunjungan lalu tak terlihat di rak lalu terlanjur dihitung laku,
 * dan karena itu ditolak {@code RETURN_EXCEEDS_QUOTATION} oleh balance stock (J16).
 * Memperlakukannya sebagai retur akan mengurangi tagihan atas uang yang sudah diterima.</p>
 *
 * <p><b>Menunjuk QUOTATION, bukan invoice</b> (J20). Yang ditukar selalu barang dari sebuah
 * slip, dan quotation adalah dokumen barangnya; invoice hanya dokumen uangnya. Menunjuk
 * invoice membuat swap atas slip konsinyasi yang belum menerbitkan tagihan mustahil dicatat.
 * Slipnya BOLEH yang sudah {@code is_returned} — justru itu yang paling lazim, sebab barang
 * yang tertagih adalah barang yang perhitungannya sudah selesai.</p>
 *
 * <p><b>TUNTAS SEKETIKA.</b> Tidak ada kolom keadaan dan tidak ada dokumen yang menggantung:
 * barangnya sudah dibayar, jadi begitu ditukar ia milik outlet. Per item, gerakan stoknya
 * karena itu {@code IN} (— → van, kondisi retur) + {@code OUT} (van → —, {@code GOOD}),
 * keduanya {@code ref_type = SWAP} — <b>lokasi ledger {@code OUTLET} tidak tersentuh</b>.
 * Toko memang tetap memegang jumlah yang sama: yang keluar dan yang masuk sama banyak.</p>
 */
@Entity
@Table(name = "swaps", schema = "sales")
@Getter
@Setter
@NoArgsConstructor
public class Swap {

    /**
     * Ditetapkan KLIEN bila dikirim (§3.1a) — karena itu tanpa {@code @GeneratedValue},
     * sama seperti {@code Invoice}, {@code Quotation}, {@code Receipt}, dan
     * {@code FocTransaction}. Tanpa id dari perangkat, swap yang dicatat tanpa sinyal tak
     * punya nama sampai server menjawabnya.
     */
    @Id
    private UUID id;

    /** Slip asal barang yang ditukar; boleh slip yang sudah ditutup. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "quotation_id", nullable = false)
    private Quotation quotation;

    /** FK lintas modul ke outlets(id) — UUID polos. */
    @Column(name = "outlet_id", nullable = false)
    private UUID outletId;

    /** FK lintas modul ke trips(id) — UUID polos. */
    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_id")
    private Activity activity;

    @Column(name = "notes")
    private String notes;

    /**
     * Zona pembuatan dokumen (id IANA), dari body — bukan dibaca server.
     *
     * <p>Ditambahkan 29 Agu 2026; sebelumnya swaps satu-satunya dokumen sales tanpa kolom
     * ini. Movement yang lahir darinya MEWARISI zona ini, dan server berjalan UTC
     * ({@code UtcTimeZoneVerifier} menolak boot bila bukan) sehingga membacanya di sana
     * membuat setiap mutasi tampil meleset dari dokumen yang melahirkannya.</p>
     */
    @Column(name = "created_tz", nullable = false, length = 64)
    private String createdTz;

    @Column(name = "created_by_user_id", nullable = false)
    private UUID createdByUserId;

    /**
     * Dibatalkan bersama kunjungannya (§7.4).
     *
     * <p>Ini TIDAK membatalkan keputusan 29 Agu bahwa swap tuntas seketika sehingga tak punya
     * kolom keadaan: {@code settledAt} dicabut karena ia menjanjikan keadaan "belum tuntas"
     * yang tak pernah ada. Kolom ini beda jenisnya — ia tidak menerangkan kemajuan swap,
     * melainkan mencatat bahwa KUNJUNGAN yang melahirkannya dinyatakan keliru, dan itu
     * keadaan yang bisa menimpa dokumen apa pun.</p>
     */
    @Column(name = "canceled_at")
    private LocalDateTime canceledAt;

    @Column(name = "cancel_reason")
    private String cancelReason;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
