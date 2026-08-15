package com.anekasnack.stock.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.stock.client.StockClient.MoveCommand;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.client.TitipPlaceKind;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.repository.StockBalanceRepository;
import com.anekasnack.stock.repository.StockLocationRepository;
import com.anekasnack.stock.service.StockMovementService;
import com.anekasnack.stock.service.StockMovementService.MovementCommand;
import com.anekasnack.stock.service.cache.StockDataCache;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Jembatan modul trip/sales ke mutasi stok — pembungkus, bukan jalur mutasi kedua. */
@ExtendWith(MockitoExtension.class)
class StockClientImplTest {

    private static final UUID PRODUK = UUID.randomUUID();
    private static final UUID GUDANG = UUID.randomUUID();
    private static final UUID VAN = UUID.randomUUID();
    private static final UUID AKTOR = UUID.randomUUID();

    @Mock
    private StockMovementService movementService;
    @Mock
    private StockLocationRepository locationRepository;
    @Mock
    private StockBalanceRepository balanceRepository;
    @Mock
    private StockDataCache cache;

    @InjectMocks
    private StockClientImpl stockClient;

    @Test
    @DisplayName("move menerjemahkan id lokasi menjadi entity dan meneruskan createdTz apa adanya")
    void moveMeneruskanZonaDokumenSumber() {
        when(locationRepository.findById(GUDANG)).thenReturn(Optional.of(lokasi(GUDANG,
                StockLocationType.WAREHOUSE, "Gudang Utama")));
        when(locationRepository.findById(VAN)).thenReturn(Optional.of(lokasi(VAN,
                StockLocationType.VAN, "Van Sales A")));

        stockClient.move(perintah(GUDANG, VAN, 178, "Asia/Makassar"));

        ArgumentCaptor<MovementCommand> captor = ArgumentCaptor.forClass(MovementCommand.class);
        verify(movementService).move(captor.capture());
        MovementCommand cmd = captor.getValue();
        assertThat(cmd.fromLocation().getId()).isEqualTo(GUDANG);
        assertThat(cmd.toLocation().getId()).isEqualTo(VAN);
        assertThat(cmd.qty()).isEqualTo(178);
        // Jebakan #6: zona dokumen sumber diteruskan, TIDAK dibaca ulang dari server (UTC).
        assertThat(cmd.createdTz()).isEqualTo("Asia/Makassar");
    }

    @Test
    @DisplayName("sisi null tetap null — OUT final / IN produksi tidak boleh dipaksa punya lokasi")
    void sisiNullDibiarkanNull() {
        when(locationRepository.findById(VAN)).thenReturn(Optional.of(lokasi(VAN,
                StockLocationType.VAN, "Van Sales A")));

        stockClient.move(perintah(null, VAN, 10, "Asia/Jakarta"));

        ArgumentCaptor<MovementCommand> captor = ArgumentCaptor.forClass(MovementCommand.class);
        verify(movementService).move(captor.capture());
        assertThat(captor.getValue().fromLocation()).isNull();
    }

    @Test
    @DisplayName("lokasi yang disebut tapi tidak ada ditolak, bukan diam-diam jadi null")
    void lokasiTidakDikenalDitolak() {
        when(locationRepository.findById(GUDANG)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> stockClient.move(perintah(GUDANG, VAN, 5, "Asia/Jakarta")))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining(GUDANG.toString());

        verifyNoInteractions(movementService);
    }

    @Test
    @DisplayName("moveAll menerapkan tiap baris tapi menaikkan versi cache SEKALI")
    void moveAllBumpCacheSekali() {
        when(locationRepository.findById(GUDANG)).thenReturn(Optional.of(lokasi(GUDANG,
                StockLocationType.WAREHOUSE, "Gudang Utama")));
        when(locationRepository.findById(VAN)).thenReturn(Optional.of(lokasi(VAN,
                StockLocationType.VAN, "Van Sales A")));

        stockClient.moveAll(List.of(
                perintah(GUDANG, VAN, 178, "Asia/Jakarta"),
                perintah(GUDANG, VAN, 50, "Asia/Jakarta"),
                perintah(GUDANG, VAN, 20, "Asia/Jakarta")));

        verify(movementService, times(3)).move(any());
        verify(cache, times(1)).bumpVersion(any(String[].class));
    }

    @Test
    @DisplayName("moveAll dengan daftar kosong tidak menyentuh apa pun")
    void moveAllKosongTidakMelakukanApaPun() {
        stockClient.moveAll(List.of());

        verifyNoInteractions(movementService);
        verifyNoInteractions(cache);
    }

    @Test
    @DisplayName("titip di tempat yang sudah dikenal memakai lokasi yang ada, tidak membuat kembar")
    void titipMemakaiLokasiYangSudahAda() {
        StockLocation adaDuluan = lokasi(UUID.randomUUID(), StockLocationType.CARGO_TITIP,
                "Loket Indah Cargo Sidempuan");
        when(locationRepository.findTitipByName("Loket Indah Cargo Sidempuan"))
                .thenReturn(Optional.of(adaDuluan));

        UUID hasil = stockClient.findOrCreateTitipLocation("  Loket Indah Cargo Sidempuan  ",
                TitipPlaceKind.LOKET);

        assertThat(hasil).isEqualTo(adaDuluan.getId());
        verify(locationRepository, never()).save(any());
    }

    @Test
    @DisplayName("tempat titip baru dibuat sebagai CARGO_TITIP ber-metadata kind")
    void titipTempatBaruDibuat() {
        when(locationRepository.findTitipByName("Rumah Pak Budi, Medan"))
                .thenReturn(Optional.empty());
        when(locationRepository.save(any())).thenAnswer(inv -> {
            StockLocation l = inv.getArgument(0);
            l.setId(UUID.randomUUID());
            return l;
        });

        stockClient.findOrCreateTitipLocation("Rumah Pak Budi, Medan", TitipPlaceKind.OTHER);

        ArgumentCaptor<StockLocation> captor = ArgumentCaptor.forClass(StockLocation.class);
        verify(locationRepository).save(captor.capture());
        StockLocation dibuat = captor.getValue();
        assertThat(dibuat.getType()).isEqualTo(StockLocationType.CARGO_TITIP);
        assertThat(dibuat.getName()).isEqualTo("Rumah Pak Budi, Medan");
        assertThat(dibuat.getMetadata()).isEqualTo("{\"kind\":\"OTHER\"}");
        assertThat(dibuat.isActive()).isTrue();
    }

    @Test
    @DisplayName("nama tempat titip kosong ditolak — lokasi tanpa nama mustahil dicari lagi")
    void namaTitipKosongDitolak() {
        assertThatThrownBy(() -> stockClient.findOrCreateTitipLocation("   ", TitipPlaceKind.LOKET))
                .isInstanceOf(BusinessException.class);

        verifyNoInteractions(movementService);
    }

    @Test
    @DisplayName("totalQtyByLocation menjumlahkan SEMUA kondisi lewat query, bukan di Java")
    void totalQtyDihitungDiDatabase() {
        when(balanceRepository.sumQtyByLocation(VAN)).thenReturn(37L);

        assertThat(stockClient.totalQtyByLocation(VAN)).isEqualTo(37L);
    }

    private static MoveCommand perintah(UUID from, UUID to, int qty, String tz) {
        return new MoveCommand(PRODUK, from, to, qty, StockCondition.GOOD,
                StockMovementType.TRANSFER, StockMovementRef.VAN_LOADING, UUID.randomUUID(),
                "VL-0826-000001", AKTOR, "Muat van", tz);
    }

    private static StockLocation lokasi(UUID id, StockLocationType type, String name) {
        StockLocation location = new StockLocation();
        location.setId(id);
        location.setType(type);
        location.setName(name);
        return location;
    }
}
