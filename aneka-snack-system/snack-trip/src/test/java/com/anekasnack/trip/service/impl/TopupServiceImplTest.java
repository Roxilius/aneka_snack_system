package com.anekasnack.trip.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.common.event.NotificationEvent;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.trip.entity.TopupRequest;
import com.anekasnack.trip.entity.TopupRequestStatus;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.CreateTopupRequest;
import com.anekasnack.trip.model.RejectTopupRequest;
import com.anekasnack.trip.model.TopupRequestResponse;
import com.anekasnack.trip.repository.CargoShipmentItemRepository;
import com.anekasnack.trip.repository.TopupRequestItemRepository;
import com.anekasnack.trip.repository.TopupRequestRepository;
import com.anekasnack.trip.service.TripLookup;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.context.ApplicationEventPublisher;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Permintaan top-up (§6.3) — tidak menggerakkan stok, dan tidak punya aksi "Penuhi". */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TopupServiceImplTest {

    private static final UUID TRIP_ID = UUID.randomUUID();
    private static final UUID REQ_ID = UUID.randomUUID();
    private static final UUID SANJAI = UUID.randomUUID();
    private static final UUID AKTOR = UUID.randomUUID();

    @Mock
    private TopupRequestRepository requestRepository;
    @Mock
    private TopupRequestItemRepository itemRepository;
    @Mock
    private CargoShipmentItemRepository cargoItemRepository;
    @Mock
    private TripLookup lookup;
    @Mock
    private ProductClient productClient;
    @Mock
    private UserClient userClient;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private TopupServiceImpl service;

    private Trip trip;
    private TopupRequest request;

    @BeforeEach
    void setUp() {
        trip = new Trip();
        trip.setId(TRIP_ID);
        trip.setStatus(TripStatus.IN_PROGRESS);

        request = new TopupRequest();
        request.setId(REQ_ID);
        request.setTrip(trip);
        request.setStatus(TopupRequestStatus.PENDING);

        when(lookup.resolveTrip(TRIP_ID)).thenReturn(trip);
        when(productClient.getProducts(anyCollection())).thenReturn(Map.of());
        when(userClient.getUsers(anyCollection())).thenReturn(List.of());
        when(requestRepository.saveAndFlush(any())).thenAnswer(inv -> {
            TopupRequest r = inv.getArgument(0);
            r.setId(REQ_ID);
            return r;
        });
        when(requestRepository.findForUpdate(REQ_ID)).thenReturn(Optional.of(request));
        when(itemRepository.findByRequestIdIn(any())).thenReturn(List.of());
    }

    @Test
    @DisplayName("permintaan baru berstatus PENDING dan memancarkan TOPUP_PENDING ke gudang")
    void permintaanBaruMemancarkanEvent() {
        TopupRequestResponse hasil = service.create(permintaan(), AKTOR);

        assertThat(hasil.status()).isEqualTo(TopupRequestStatus.PENDING);

        ArgumentCaptor<NotificationEvent> captor =
                ArgumentCaptor.forClass(NotificationEvent.class);
        verify(eventPublisher).publishEvent(captor.capture());
        NotificationEvent event = captor.getValue();
        assertThat(event.type()).isEqualTo("TOPUP_PENDING");
        assertThat(event.recipientRole()).isEqualTo("WAREHOUSE_STAFF");
        assertThat(event.link()).isEqualTo("/warehouse/topup-requests");
        assertThat(event.metadata()).containsEntry("tripId", TRIP_ID.toString());
    }

    @Test
    @DisplayName("trip yang tidak berjalan ditolak lewat TripLookup")
    void tripTidakBerjalanDitolak() {
        org.mockito.Mockito.doThrow(new BusinessException(
                        com.anekasnack.platform.client.ErrorCode.TRIP_NOT_ACTIVE, "bukan IN_PROGRESS"))
                .when(lookup).ensureInProgress(trip);

        assertThatThrownBy(() -> service.create(permintaan(), AKTOR))
                .isInstanceOf(BusinessException.class);

        verify(requestRepository, never()).saveAndFlush(any());
        verify(eventPublisher, never()).publishEvent(any(NotificationEvent.class));
    }

    @Test
    @DisplayName("tolak: status jadi REJECTED dan alasannya tersimpan")
    void tolakMenyimpanAlasan() {
        TopupRequestResponse hasil = service.reject(REQ_ID,
                new RejectTopupRequest("Stok gudang habis"), AKTOR);

        assertThat(hasil.status()).isEqualTo(TopupRequestStatus.REJECTED);
        assertThat(request.getRejectReason()).isEqualTo("Stok gudang habis");
    }

    @Test
    @DisplayName("permintaan yang sudah dipenuhi tidak bisa ditolak belakangan")
    void permintaanSudahDiprosesTidakBisaDitolak() {
        request.setStatus(TopupRequestStatus.FULFILLED);

        assertThatThrownBy(() -> service.reject(REQ_ID, new RejectTopupRequest("alasan"), AKTOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("sudah diproses");
    }

    private static CreateTopupRequest permintaan() {
        return new CreateTopupRequest(TRIP_ID, "Loket Indah Cargo Sidempuan",
                "Stok sanjai menipis",
                List.of(new CreateTopupRequest.Item(SANJAI, 200)), "Asia/Jakarta");
    }
}
