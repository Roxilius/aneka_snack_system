package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Invoice;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Invoice — SISI BACA saja (API_CONTRACT §8). Penerbitan invoice lahir dari alur
 * balance stock di modul penjualan lapangan, bukan dari layar back-office.
 */
public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {

    /**
     * Riwayat transaksi satu outlet, terbaru dulu.
     *
     * <p>Urutan ditetapkan di query, bukan diserahkan ke {@code Pageable}: kartu
     * "Transaksi Terakhir" hanya menampilkan beberapa baris teratas, dan urutan yang
     * bisa diganti pemanggil membuat "terakhir" berarti hal berbeda di tiap layar.</p>
     */
    /**
     * <p><b>{@code outletId} boleh null sejak 12 Agu 2026.</b> Invoice WALK-IN punya
     * {@code outlet_id IS NULL} — di sini nullable-nya hanya konvensi kolom, TANPA
     * CHECK penjaga seperti {@code quotations_walk_in_or_outlet} pada quotation yang
     * melahirkannya. Predikat lama {@code i.outletId = :outletId}
     * tidak pernah benar untuk baris itu — {@code NULL = ?} selalu unknown di SQL.
     * Akibatnya penjualan walk-in bisa TERCATAT tapi tak pernah TERBACA: uangnya
     * masuk database lalu hilang dari setiap layar. {@code tripId} adalah jalan
     * masuknya, sebab {@code invoices.trip_id} NOT NULL termasuk untuk walk-in.</p>
     */
    @Query("""
            select i from Invoice i
            where (:outletId is null or i.outletId = :outletId)
              and (:tripId is null or i.tripId = :tripId)
            order by i.issuedAt desc
            """)
    Page<Invoice> search(@Param("outletId") UUID outletId,
                         @Param("tripId") UUID tripId,
                         Pageable pageable);

    /**
     * Ringkasan penjualan satu outlet sejak sebuah waktu — dihitung DB, bukan dengan
     * menjumlahkan halaman invoice di layar (conventions.md §1: angka agregat selalu
     * dari backend; daftar di layar hanya memuat satu halaman).
     *
     * <p>{@code VOID} dikecualikan: invoice yang dibatalkan bukan penjualan, dan
     * memasukkannya membuat KPI 30 hari melaporkan uang yang tidak pernah ada.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.SalesTotal(
                       coalesce(sum(i.totalAmount), 0L), count(i))
            from Invoice i
            where i.outletId = :outletId
              and i.issuedAt >= :since
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            """)
    SalesTotal sumSince(@Param("outletId") UUID outletId, @Param("since") LocalDateTime since);

    /**
     * Ringkasan penjualan SE-PERUSAHAAN pada rentang {@code [from, to)} — dasar KPI
     * dashboard owner (API_CONTRACT §14.1).
     *
     * <p>Terpisah dari {@link #sumSince} yang mewajibkan {@code outletId}: menjadikan
     * outlet opsional di satu method berarti sebuah salah ketik {@code null} diam-diam
     * mengubah "penjualan satu toko" menjadi "penjualan seluruh perusahaan". Dua nama
     * berbeda untuk dua pertanyaan berbeda.</p>
     *
     * <p>Batas atas EKSKLUSIF supaya periode berurutan tidak menghitung ganda transaksi
     * yang jatuh persis di perbatasan tengah malam. {@code VOID} dikecualikan, alasan
     * yang sama dengan {@link #sumSince}.</p>
     *
     * <p><b>Batasnya {@code LocalDateTime} berisi UTC</b>, dan itu hanya benar selama JVM
     * berjalan di UTC — dijamin {@code UtcTimeZoneVerifier} yang menolak boot bila tidak.
     * Alasannya: parameter {@code LocalDateTime} ditafsirkan di zona JVM saat di-bind,
     * sehingga di server WIB jendelanya mundur 7 jam dan invoice 31 Juli ikut terhitung
     * sebagai penjualan Agustus (terukur pada database nyata, 11 Agu 2026). {@code Instant}
     * tidak bisa dipakai di sini — Hibernate menolaknya terhadap atribut
     * {@code LocalDateTime} ({@code QueryArgumentException}).</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.SalesTotal(
                       coalesce(sum(i.totalAmount), 0L), count(i))
            from Invoice i
            where i.issuedAt >= :from
              and i.issuedAt < :to
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            """)
    SalesTotal sumBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    /**
     * Penjualan per HARI KALENDER pada zona {@code zoneId} — sumber grafik tren (§14.1).
     *
     * <p>Native, bukan JPQL: {@code AT TIME ZONE} tidak ada di JPQL, dan tanpa itu
     * pengelompokan terjadi di UTC — penjualan pukul 00:00–07:00 WIB akan jatuh ke
     * batang "kemarin" pada grafik yang sumbunya dibaca sebagai WIB.</p>
     *
     * <p>Dua kali {@code AT TIME ZONE} memang disengaja: kolomnya
     * {@code timestamp without time zone} berisi UTC (DB_SCHEMA §1), jadi yang pertama
     * memberitahu Postgres bahwa angka itu UTC, yang kedua memindahkannya ke zona
     * tampilan. Satu saja menghasilkan pergeseran diam-diam sebesar offset zona.</p>
     *
     * <p>Perhatikan bahwa {@code AT TIME ZONE} hanya ada di SELECT (untuk menentukan
     * batang mana), TIDAK di WHERE: memfungsikan kolom pada penyaringan membuat
     * predikatnya non-sargable dan index {@code issued_at} berhenti terpakai. Batasnya
     * ikut aturan {@link #sumBetween}.</p>
     *
     * <p>Hari tanpa transaksi TIDAK muncul sebagai baris (sifat {@code group by});
     * pemanggil yang mengisinya dengan nol.</p>
     */
    @Query(value = """
            SELECT (i.issued_at AT TIME ZONE 'UTC' AT TIME ZONE :zoneId)::date AS bucket_date,
                   COALESCE(SUM(i.total_amount), 0)                            AS amount
            FROM sales.invoices i
            WHERE i.issued_at >= :from
              AND i.issued_at < :to
              AND i.status <> 'VOID'
            GROUP BY 1
            ORDER BY 1
            """, nativeQuery = true)
    List<SalesDayRow> sumByDayBetween(@Param("from") LocalDateTime from,
                                      @Param("to") LocalDateTime to,
                                      @Param("zoneId") String zoneId);

    /**
     * Invoice terbaru SE-PERUSAHAAN, terbaru dulu — kartu "Transaksi Terakhir" (§14.1).
     *
     * <p>Urutan ditetapkan di query dengan alasan yang sama seperti
     * {@link #findByOutletId}: "terakhir" harus berarti hal yang sama di setiap layar.
     * Jumlah baris dibatasi pemanggil lewat {@code Pageable}.</p>
     */
    @Query("""
            select i from Invoice i
            where i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            order by i.issuedAt desc
            """)
    List<Invoice> findRecent(Pageable pageable);
}
