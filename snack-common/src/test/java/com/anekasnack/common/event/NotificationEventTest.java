package com.anekasnack.common.event;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class NotificationEventTest {

    @Test
    @DisplayName("sasaran peran: daftar user kosong, peran terisi")
    void sasaranPeran() {
        NotificationEvent event = NotificationEvent.toRole("TOPUP_PENDING", "WAREHOUSE_STAFF",
                "Permintaan top-up baru", "Sales meminta tambahan stok",
                "/warehouse/topup-requests", Map.of("refId", "abc"));

        assertThat(event.recipientRole()).isEqualTo("WAREHOUSE_STAFF");
        assertThat(event.recipientUserIds()).isEmpty();
        assertThat(event.metadata()).containsEntry("refId", "abc");
    }

    @Test
    @DisplayName("sasaran orang: peran kosong, daftar user terisi")
    void sasaranOrang() {
        UUID userId = UUID.randomUUID();

        NotificationEvent event = NotificationEvent.toUsers("GENERIC", List.of(userId),
                "Halo", null, null, Map.of());

        assertThat(event.recipientRole()).isNull();
        assertThat(event.recipientUserIds()).containsExactly(userId);
    }

    @Test
    @DisplayName("null pada koleksi menjadi kosong — pendengar tak perlu menjaga null")
    void koleksiNullMenjadiKosong() {
        NotificationEvent event = new NotificationEvent("GENERIC", "Halo", null, null,
                null, null, null);

        assertThat(event.recipientUserIds()).isEmpty();
        assertThat(event.metadata()).isEmpty();
    }

    @Test
    @DisplayName("isinya disalin & tak bisa diubah — event yang sudah dipancarkan tidak boleh berubah")
    void isiTidakBisaDiubahSetelahDipancarkan() {
        List<UUID> sumber = new ArrayList<>(List.of(UUID.randomUUID()));
        Map<String, String> meta = new HashMap<>(Map.of("k", "v"));

        NotificationEvent event = new NotificationEvent("GENERIC", "Halo", null, null,
                null, sumber, meta);
        sumber.add(UUID.randomUUID());
        meta.put("k2", "v2");

        // Salinan diambil saat konstruksi: perubahan pada sumber tidak merembes ke event
        // yang mungkin sudah sampai ke pendengar lain.
        assertThat(event.recipientUserIds()).hasSize(1);
        assertThat(event.metadata()).hasSize(1);
        assertThatThrownBy(() -> event.recipientUserIds().add(UUID.randomUUID()))
                .isInstanceOf(UnsupportedOperationException.class);
    }
}
