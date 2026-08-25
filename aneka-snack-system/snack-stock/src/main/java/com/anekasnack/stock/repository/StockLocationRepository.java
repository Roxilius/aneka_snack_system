package com.anekasnack.stock.repository;

import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.entity.StockLocation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Lokasi stok — validasi (resolve) lokasi di service, daftar untuk dropdown, dan lokasi titip ad-hoc. */
public interface StockLocationRepository extends JpaRepository<StockLocation, UUID> {

    /**
     * Daftar berfilter untuk {@code GET /stock/locations} (API_CONTRACT §5.5).
     * Terurut nama agar dropdown tidak berubah susunan tiap kali dimuat.
     */
    @Query("""
            select l from StockLocation l
            where (:type is null or l.type = :type)
              and (:isActive is null or l.isActive = :isActive)
            order by l.name asc
            """)
    List<StockLocation> search(@Param("type") StockLocationType type,
                               @Param("isActive") Boolean isActive);

    /**
     * Cari lokasi titip ad-hoc yang sudah ada, dibandingkan tanpa peduli besar-kecil huruf
     * (API_CONTRACT §6.4).
     *
     * <p>Nama tempat titip diketik bebas di lapangan, jadi "Loket Indah Cargo" dan
     * "loket indah cargo" hampir pasti tempat yang sama. Membiarkannya menjadi dua lokasi
     * membuat saldo satu tempat terbelah, dan sales yang datang mengambil hanya melihat
     * separuh titipannya.</p>
     *
     * <p>Dibatasi {@code type = CARGO_TITIP}: gudang dan van bernama sama tidak boleh
     * ikut tertangkap.</p>
     */
    @Query("""
            select l from StockLocation l
            where l.type = com.anekasnack.stock.client.StockLocationType.CARGO_TITIP
              and lower(l.name) = lower(:name)
            """)
    Optional<StockLocation> findTitipByName(@Param("name") String name);

    /**
     * Lokasi {@code OUTLET} milik sebuah toko (D2) — dicari lewat {@code outletId}, bukan
     * nama, karena nama toko boleh berubah sementara saldonya tidak boleh ikut berpindah.
     *
     * <p>Tanpa penyaring {@code isActive}: lokasi outlet tidak pernah dinonaktifkan seperti
     * lokasi titip, dan menyaringnya justru akan membuat lokasi kedua lahir untuk toko yang
     * sama begitu ada yang menonaktifkannya secara manual.</p>
     */
    @Query("""
            select l from StockLocation l
            where l.type = com.anekasnack.stock.client.StockLocationType.OUTLET
              and l.outletId = :outletId
            """)
    Optional<StockLocation> findByOutletId(@Param("outletId") UUID outletId);

    /**
     * Lokasi transit cargo — dipakai {@code StockClient.findTransitLocation}.
     *
     * <p>{@code order by createdAt} membuat hasilnya STABIL bila kelak ada lebih dari
     * satu: tanpa urutan eksplisit, PostgreSQL bebas mengembalikan baris berbeda antar
     * panggilan, dan barang bisa dikirim ke satu lokasi transit lalu dicari di lokasi
     * lain saat diambil.</p>
     */
    @Query("""
            select l from StockLocation l
            where l.type = com.anekasnack.stock.client.StockLocationType.CARGO_IN_TRANSIT
              and l.isActive = true
            order by l.createdAt asc
            """)
    List<StockLocation> findTransitLocations();

    /**
     * Van AKTIF milik seorang sales — dipakai {@code StockClient.findOrCreateVanForSales}.
     *
     * <p>Dicari lewat {@code owner_user_id}, bukan nama: nama van boleh diubah kapan saja,
     * dan pencocokan lewat nama akan diam-diam melahirkan van kedua untuk orang yang sama
     * — lalu stoknya terbelah antara dua baris tanpa ada yang menyadarinya.</p>
     *
     * <p>{@code order by createdAt} menjaga hasilnya STABIL bila satu sales terlanjur
     * punya lebih dari satu van (mis. disisipkan manual sebelum jalur ini ada): tanpa
     * urutan eksplisit PostgreSQL bebas mengembalikan baris berbeda antar panggilan, dan
     * trip berikutnya bisa memuat van yang bukan van yang dipakai trip sebelumnya.</p>
     */
    @Query("""
            select l from StockLocation l
            where l.type = com.anekasnack.stock.client.StockLocationType.VAN
              and l.ownerUserId = :salesUserId
              and l.isActive = true
            order by l.createdAt asc
            """)
    List<StockLocation> findVansOwnedBy(@Param("salesUserId") UUID salesUserId);
}
