package com.anekasnack.sales.service.support;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityServiceType;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.repository.ActivityRepository;
import com.anekasnack.trip.client.TripClient;
import com.anekasnack.trip.client.TripClientResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Pagar yang berdiri di depan SETIAP dokumen lapangan: trip yang sah, dan kunjungan yang
 * masih boleh menerima transaksi.
 *
 * <p><b>Kenapa ia dipisah ke sini</b> (24 Agu 2026). Aturannya sudah disalin dua kali —
 * {@code QuotationServiceImpl} dan {@code BalanceStockServiceImpl} — dan kuitansi lapangan
 * akan menjadikannya salinan ketiga. Yang menyimpang dari salinan semacam ini bukan
 * keberadaan pagarnya (ia jarang dihapus) melainkan ISI-nya: sebuah status kunjungan baru,
 * atau sebuah pengecualian yang disepakati, akan disisipkan di satu berkas dan terlewat di
 * dua lainnya — dan dokumen yang lolos lewat celah itu tidak terlihat salah di layar mana
 * pun, sebab angkanya memang benar.</p>
 *
 * <p><b>Ia TIDAK menyentuh stok, uang, maupun dokumen.</b> Isinya semata pembacaan dan
 * lemparan; itulah yang membuatnya aman dipanggil paling awal di setiap jalur tulis, sebelum
 * satu baris pun ditulis.</p>
 */
@Component
@RequiredArgsConstructor
public class VisitGuard {

    private final ActivityRepository activityRepository;
    private final TripClient tripClient;

    /**
     * Kunjungan yang masih boleh menerima transaksi — ada, milik sales ini, terbuka, dan
     * bukan "toko tutup".
     *
     * @param outletId outlet yang mengklaim kunjungan ini; {@code null} berarti tidak
     *                 dicocokkan. Pemanggil yang MENERIMA {@code outletId} dari klien wajib
     *                 mengisinya — tanpa itu, dokumen bisa mengaku milik toko lain daripada
     *                 toko yang benar-benar dikunjungi, dan barang/uangnya menempel ke
     *                 pihak yang salah. Pemanggil yang MENURUNKAN outletnya dari kunjungan
     *                 ini (balance stock) tak punya sisi kedua untuk dicocokkan.
     * @throws ResourceNotFoundException kunjungan tak ada — termasuk bila ia milik sales
     *                                   LAIN: menjawab "ada tapi bukan milikmu" memberi tahu
     *                                   penanya sesuatu yang tak perlu diketahuinya
     */
    public Activity requireOpenActivity(UUID activityId, UUID outletId, UUID salesUserId) {
        if (activityId == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Kunjungan wajib disebut; mulai check-in dulu di outlet ini");
        }
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Kunjungan " + activityId + " tidak ditemukan"));
        if (!salesUserId.equals(activity.getSalesUserId())) {
            throw new ResourceNotFoundException("Kunjungan " + activityId + " tidak ditemukan");
        }
        if (outletId != null && !outletId.equals(activity.getOutletId())) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Kunjungan ini bukan milik outlet yang disebut");
        }
        if (activity.getServiceType() == ActivityServiceType.CLOSED) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Kunjungan ini dicatat sebagai TOKO TUTUP, jadi tidak bisa punya transaksi");
        }
        if (activity.getStatus() != ActivityStatus.STARTED) {
            throw new BusinessException(ErrorCode.ACTIVITY_ALREADY_COMPLETED,
                    "Kunjungan sudah ditutup; buka kunjungan baru untuk mencatat transaksi");
        }
        return activity;
    }

    /**
     * Trip yang sedang BERJALAN dan milik sales ini.
     *
     * @param penolakan kalimat yang menyusul saat tripnya belum berangkat/sudah ditutup,
     *                  mis. {@code "slip tidak bisa diterbitkan"}. Diminta per pemanggil
     *                  karena yang tertahan berbeda-beda, dan pesan generik memaksa sales
     *                  menebak pekerjaan mana yang barusan ditolak.
     */
    public TripClientResponse requireOwnActiveTrip(UUID tripId, UUID salesUserId,
                                                   String penolakan) {
        TripClientResponse trip = tripClient.getTrip(tripId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Trip " + tripId + " tidak ditemukan"));
        // Trip orang lain tidak diakui ada — alasan yang sama dengan kunjungan di atas.
        if (!salesUserId.equals(trip.salesUserId())) {
            throw new ResourceNotFoundException("Trip " + tripId + " tidak ditemukan");
        }
        if (!"IN_PROGRESS".equals(trip.status())) {
            throw new BusinessException(ErrorCode.TRIP_NOT_ACTIVE,
                    "Trip belum berangkat atau sudah ditutup; " + penolakan);
        }
        return trip;
    }
}
