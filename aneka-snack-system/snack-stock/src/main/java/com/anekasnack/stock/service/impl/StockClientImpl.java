package com.anekasnack.stock.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockLocationClientResponse;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.TitipPlaceKind;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.StockLocationRepository;
import com.anekasnack.stock.service.StockMovementService;
import com.anekasnack.stock.service.StockMovementService.MovementCommand;
import com.anekasnack.stock.service.cache.StockDataCache;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static com.anekasnack.stock.service.cache.StockDataCache.RES_BALANCES;
import static com.anekasnack.stock.service.cache.StockDataCache.RES_MOVEMENTS;

/**
 * Implementasi {@link StockClient} — jembatan modul trip/sales ke mutasi stok.
 *
 * <p><b>Pembungkus, bukan jalur mutasi kedua.</b> Setiap perpindahan tetap melewati
 * {@link StockMovementService#move} yang sama dengan yang dipakai batch produksi dan
 * opname (DB_SCHEMA §11.2). Yang dikerjakan kelas ini hanya menerjemahkan id lokasi
 * menjadi entity — pekerjaan yang harus ada di SINI, bukan di modul pemanggil, sebab
 * entity {@code StockLocation} tidak boleh keluar dari modul stok.</p>
 *
 * <p>Semua method tulis memakai {@code Propagation.REQUIRED} (bawaan): dipanggil dari
 * dalam transaksi service trip, keduanya jadi satu unit yang batal bersama.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StockClientImpl implements StockClient {

    private final StockMovementService movementService;
    private final StockLocationRepository locationRepository;
    private final StockBalanceRepository balanceRepository;
    private final StockDataCache cache;

    @Override
    @Transactional
    public void move(MoveCommand command) {
        movementService.move(toMovementCommand(command));
        cache.bumpVersion(RES_MOVEMENTS, RES_BALANCES);
    }

    @Override
    @Transactional
    public void moveAll(List<MoveCommand> commands) {
        if (commands.isEmpty()) {
            return;
        }
        for (MoveCommand command : commands) {
            movementService.move(toMovementCommand(command));
        }
        // Versi cache dinaikkan SEKALI di akhir, bukan per baris: setiap bump adalah
        // perjalanan ke Redis, dan pembaca tidak melihat keadaan setengah jadi karena
        // seluruh dokumen ini berada dalam satu transaksi.
        cache.bumpVersion(RES_MOVEMENTS, RES_BALANCES);
        log.info("{} pergerakan stok dari dokumen {} diterapkan", commands.size(),
                commands.getFirst().docNo());
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<StockLocationClientResponse> getLocation(UUID locationId) {
        return locationRepository.findById(locationId).map(StockClientImpl::toClientResponse);
    }

    @Override
    @Transactional
    public UUID findOrCreateTitipLocation(String name, TitipPlaceKind kind) {
        String trimmed = name == null ? "" : name.trim();
        if (trimmed.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Nama tempat titip wajib diisi");
        }
        return locationRepository.findTitipByName(trimmed)
                .map(StockLocation::getId)
                .orElseGet(() -> createTitipLocation(trimmed, kind));
    }

    /**
     * Lokasi {@code OUTLET} milik sebuah toko — temukan dulu, baru buat (D2).
     *
     * <p>Nama hanya LABEL; identitasnya {@code outletId}. Toko yang berganti nama tetap
     * memakai lokasi yang sama, dan saldonya tidak ikut terbelah — pelajaran yang sama
     * dengan van, yang juga dicari lewat pemiliknya.</p>
     *
     * <p>Perlombaan dua permintaan yang hampir bersamaan dijaga index unik parsial di DDL,
     * bukan hanya oleh urutan "cari lalu buat" di sini: keduanya bisa sama-sama mendapati
     * lokasinya belum ada, dan tanpa index itu saldo satu toko terbelah tanpa satu pun
     * galat.</p>
     */
    @Override
    @Transactional
    public UUID findOrCreateOutletLocation(UUID outletId, String outletName) {
        if (outletId == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Outlet wajib disebut untuk lokasi stok outlet");
        }
        return locationRepository.findByOutletId(outletId)
                .map(StockLocation::getId)
                .orElseGet(() -> createOutletLocation(outletId, outletName));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<UUID> findTransitLocation() {
        return locationRepository.findTransitLocations().stream()
                .findFirst()
                .map(StockLocation::getId);
    }

    @Override
    @Transactional(readOnly = true)
    public long totalQtyByLocation(UUID locationId) {
        return balanceRepository.sumQtyByLocation(locationId);
    }

    @Override
    @Transactional
    public boolean deactivateTitipLocationIfEmpty(UUID locationId) {
        StockLocation location = locationRepository.findById(locationId).orElse(null);
        // Lokasi hilang atau sudah non-aktif: tidak ada yang perlu dikerjakan. Bukan
        // error — pemanggilnya (ambil titipan) tidak boleh gagal karena pembersihan.
        if (location == null || !location.isActive()) {
            return false;
        }
        if (location.getType() != StockLocationType.CARGO_TITIP) {
            return false;
        }
        if (balanceRepository.sumQtyByLocation(locationId) != 0L) {
            return false;
        }
        location.setActive(false);
        locationRepository.save(location);
        log.info("Lokasi titip {} '{}' dinonaktifkan — isinya sudah habis diambil",
                locationId, location.getName());
        return true;
    }

    @Override
    @Transactional
    public UUID findOrCreateVanForSales(UUID salesUserId, String salesName) {
        List<StockLocation> vans = locationRepository.findVansOwnedBy(salesUserId);
        if (!vans.isEmpty()) {
            return vans.getFirst().getId();
        }
        StockLocation van = new StockLocation();
        van.setType(StockLocationType.VAN);
        // Nama hanya label; identitasnya `ownerUserId`. Fallback dipakai bila nama sales
        // tak bisa dibaca (user terhapus) — baris tanpa nama lebih sulit dikenali di
        // dropdown daripada baris ber-id.
        String label = salesName == null || salesName.isBlank()
                ? "Van " + salesUserId
                : "Van " + salesName;
        van.setName(label);
        van.setOwnerUserId(salesUserId);
        van.setActive(true);
        StockLocation saved = locationRepository.save(van);
        log.info("Van {} '{}' dibuat untuk sales {}", saved.getId(), label, salesUserId);
        return saved.getId();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<UUID> vanOwner(UUID locationId) {
        return locationRepository.findById(locationId).map(StockLocation::getOwnerUserId);
    }

    private UUID createOutletLocation(UUID outletId, String outletName) {
        StockLocation location = new StockLocation();
        location.setType(StockLocationType.OUTLET);
        // Fallback dipakai bila nama outlet tak terbaca (terhapus di tengah jalan): baris
        // tanpa nama lebih sulit dikenali di daftar lokasi daripada baris ber-id.
        location.setName(outletName == null || outletName.isBlank()
                ? "Outlet " + outletId
                : outletName);
        location.setOutletId(outletId);
        location.setActive(true);
        StockLocation saved = locationRepository.save(location);
        log.info("Lokasi outlet {} dibuat untuk outlet {}", saved.getId(), outletId);
        return saved.getId();
    }

    private UUID createTitipLocation(String name, TitipPlaceKind kind) {
        StockLocation location = new StockLocation();
        location.setType(StockLocationType.CARGO_TITIP);
        location.setName(name);
        // metadata JSONB: jenis tempat disimpan sebagai keterangan, bukan kolom
        // tersendiri — hanya lokasi titip yang memilikinya (API_CONTRACT §6.4).
        location.setMetadata("{\"kind\":\"" + kind.name() + "\"}");
        location.setActive(true);
        StockLocation saved = locationRepository.save(location);
        log.info("Lokasi titip {} '{}' dibuat ({})", saved.getId(), name, kind);
        return saved.getId();
    }

    /**
     * Terjemahkan perintah ber-id menjadi perintah ber-entity. Lokasi yang disebut tapi
     * tidak ada adalah kesalahan pemanggil, bukan keadaan yang bisa dilanjutkan: mutasi
     * dengan lokasi null akan diam-diam berubah makna (OUT final / IN dari produksi).
     */
    private MovementCommand toMovementCommand(MoveCommand cmd) {
        return new MovementCommand(cmd.productId(),
                resolveOrNull(cmd.fromLocationId()), resolveOrNull(cmd.toLocationId()),
                cmd.qty(), cmd.condition(), cmd.movementType(), cmd.refType(), cmd.refId(),
                cmd.docNo(), cmd.actorId(), cmd.notes(), cmd.createdTz());
    }

    private StockLocation resolveOrNull(UUID locationId) {
        if (locationId == null) {
            return null;
        }
        return locationRepository.findById(locationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Lokasi stok " + locationId + " tidak ditemukan"));
    }

    private static StockLocationClientResponse toClientResponse(StockLocation location) {
        return new StockLocationClientResponse(location.getId(), location.getType(),
                location.getName(), location.getOwnerUserId(), location.isActive());
    }
}
