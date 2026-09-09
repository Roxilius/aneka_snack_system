package com.anekasnack.sales.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.client.FileKind;
import com.anekasnack.platform.client.FileStorageClient;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityPhoto;
import com.anekasnack.sales.entity.ActivityServiceType;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.model.ActivityPhotoResponse;
import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.model.AddActivityPhotosRequest;
import com.anekasnack.sales.model.CreateActivityRequest;
import com.anekasnack.sales.repository.ActivityPhotoRepository;
import com.anekasnack.sales.repository.ActivityRepository;
import com.anekasnack.sales.service.ActivityService;
import com.anekasnack.sales.service.support.SalesLabeler;
import com.anekasnack.trip.client.TripClient;
import com.anekasnack.trip.client.TripClientResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Check-in kunjungan &amp; foto buktinya (API_CONTRACT §7.1–§7.2).
 *
 * <p><b>Tiga hal yang membentuk kelas ini, dan ketiganya mudah salah bila ditiru
 * sembarangan:</b></p>
 *
 * <ol>
 *   <li><b>Status outlet tidak diperiksa sama sekali.</b> Dulu butir ini menjelaskan kenapa
 *       outlet {@code PENDING_APPROVAL} tetap boleh dikunjungi meski tak boleh bertransaksi;
 *       sejak 2 Sep 2026 status itu tidak ada lagi — outlet buatan sales lahir
 *       {@code ACTIVE} (UC-S-05) dan boleh dikunjungi maupun ditransaksikan sejak menit
 *       pertama. Yang tetap berlaku dari alasan lamanya: outlet yang baru didaftarkan dari
 *       lapangan justru yang paling membutuhkan pengisian koordinat (D13–D16), sebab ia
 *       lazimnya lahir tanpa titik.</li>
 *   <li><b>Kunjungan kedua yang masih terbuka TIDAK ditolak.</b> Check-in mengantre di
 *       perangkat dan dikirim belakangan; pagar "satu kunjungan terbuka" di server akan
 *       menolak kunjungan KEDUA yang benar-benar terjadi hanya karena yang pertama belum
 *       sempat ditutup saat itu — penolakan permanen atas pekerjaan yang sah. Yang
 *       mengarahkan adalah layar, yang bisa melihat keadaan lokal.</li>
 *   <li><b>Pengisian koordinat outlet tidak boleh menjatuhkan check-in.</b> Lihat
 *       {@link #fillOutletCoordinates}.</li>
 *   <li><b>Ia melahirkan DUA bentuk episode, bukan satu</b> (26 Agu 2026). {@code WALK_IN}
 *       adalah penjualan kepada pembeli perorangan di depan van: tanpa outlet, tanpa
 *       koordinat yang perlu diisikan ke master, dan tanpa "toko tutup". Sisanya — slip,
 *       kuitansi, checkout — memakai rantai yang SAMA persis. Lihat
 *       {@link #requireConsistentKind}.</li>
 * </ol>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ActivityServiceImpl implements ActivityService {

    private final ActivityRepository activityRepository;
    private final ActivityPhotoRepository photoRepository;
    private final OutletClient outletClient;
    private final TripClient tripClient;
    private final FileStorageClient fileStorageClient;
    private final SalesLabeler labeler;

    @Override
    @Transactional
    public ActivityResponse checkIn(CreateActivityRequest request, UUID salesUserId) {
        TripClientResponse trip = tripClient.getTrip(request.tripId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Trip " + request.tripId() + " tidak ditemukan"));

        /*
         * Trip milik ORANG LAIN ditolak sebagai tidak ditemukan, bukan 403: menjawab
         * "ada tapi bukan milikmu" memberi tahu penanya bahwa trip itu ada, yang tak
         * perlu diketahuinya. Pola yang sama dipakai jalur baca trip milik sales.
         */
        if (!salesUserId.equals(trip.salesUserId())) {
            throw new ResourceNotFoundException("Trip " + request.tripId() + " tidak ditemukan");
        }
        if (!"IN_PROGRESS".equals(trip.status())) {
            throw new BusinessException(ErrorCode.TRIP_NOT_ACTIVE,
                    "Trip belum berangkat atau sudah ditutup; kunjungan tidak bisa dicatat");
        }

        ActivityKind kind = requireConsistentKind(request);

        /*
         * Outlet dibaca HANYA pada kunjungan outlet. Walk-in tak punya satu pun untuk dibaca,
         * dan `getOutlet(null)` bukan pertanyaan yang punya jawaban.
         */
        OutletClientResponse outlet = kind == ActivityKind.WALK_IN ? null
                : outletClient.getOutlet(request.outletId())
                        .orElseThrow(() -> new ResourceNotFoundException(
                                "Outlet " + request.outletId() + " tidak ditemukan"));

        // Foto diperiksa SEBELUM apa pun tersimpan: URL yang bukan terbitan kita tidak boleh
        // sempat menempel pada kunjungan, walau sesaat.
        fileStorageClient.validateUrls(FileKind.ACTIVITY, request.tripId(), request.photoUrls());

        UUID id = request.id() == null ? UUID.randomUUID() : request.id();
        if (activityRepository.existsById(id)) {
            /*
             * Id dari klien yang sudah terpakai. Ini BUKAN percobaan ulang yang wajar —
             * retry membawa `X-Idempotency-Key` yang sama dan sudah dijawab filter
             * idempotency sebelum sampai ke sini. Yang sampai ke sini adalah id yang
             * benar-benar dipakai dua kali, dan menimpanya akan menghapus kunjungan lain.
             */
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "Kunjungan dengan id " + id + " sudah ada");
        }

        /*
         * Walk-in DIPAKSA `NORMAL`, tidak sekadar berbaku `NORMAL`: `CLOSED` melahirkan
         * episode yang langsung `COMPLETED`, dan penjualan di van yang lahir tertutup tak
         * akan pernah bisa menjual apa pun — sales hanya bisa membuka yang baru, sambil
         * meninggalkan catatan kosong yang ikut terhitung sebagai kedatangan.
         */
        ActivityServiceType serviceType = kind == ActivityKind.WALK_IN
                ? ActivityServiceType.NORMAL
                : (request.serviceType() == null
                        ? ActivityServiceType.NORMAL : request.serviceType());

        Activity activity = new Activity();
        activity.setId(id);
        activity.setTripId(request.tripId());
        activity.setOutletId(request.outletId());
        activity.setKind(kind);
        activity.setServiceType(serviceType);
        activity.setCheckInAt(request.checkInAt() == null ? LocalDateTime.now() : request.checkInAt());
        activity.setCheckInLat(request.checkInLat());
        activity.setCheckInLng(request.checkInLng());
        activity.setNotes(request.notes());
        activity.setSalesUserId(salesUserId);
        activity.setCreatedTz(request.createdTz());
        /*
         * CLOSED langsung tuntas: tidak ada yang perlu di-checkout di outlet yang tertutup,
         * dan membiarkannya STARTED berarti sales menyeret kunjungan terbuka yang tak akan
         * pernah bisa ia selesaikan. Statusnya COMPLETED, bukan CANCELED — outlet tutup
         * adalah hasil kunjungan yang SAH dan benar-benar terjadi.
         */
        if (serviceType == ActivityServiceType.CLOSED) {
            activity.setStatus(ActivityStatus.COMPLETED);
            activity.setCompletedAt(activity.getCheckInAt());
        } else {
            activity.setStatus(ActivityStatus.STARTED);
        }
        /*
         * Hasil `save()` yang DIPAKAI, bukan objek yang tadi dirakit — konsekuensi langsung
         * dari id yang ditetapkan klien (§3.1a). Spring Data melihat id tidak null, menyimpulkan
         * entity ini DETACHED, lalu memanggil `merge()`; yang dikembalikan merge adalah salinan
         * MANAGED yang baru, sementara objek asli tetap transient. Anak yang menunjuk objek asli
         * karena itu ditolak `TransientPropertyValueException` — 500 tanpa keterangan, dan hanya
         * muncul pada dokumen yang punya baris anak.
         */
        Activity saved = activityRepository.save(activity);
        log.info("Activity created: id={}, trip={}, outlet={}, kind={}, status={}",
            saved.getId(), saved.getTripId(), saved.getOutletId(), saved.getKind(), saved.getStatus());

        List<ActivityPhoto> photos = savePhotos(saved, request.photoUrls(), null,
                saved.getCheckInAt());

        // Tak ada outlet, tak ada koordinat yang perlu diisikan — dan `fillOutletCoordinates`
        // sendiri sudah menolak `outletId` null lewat panggilan yang pasti gagal.
        if (kind != ActivityKind.WALK_IN) {
            fillOutletCoordinates(saved);
        }

        return toResponse(saved, outlet == null ? null : outlet.name(),
                salesName(salesUserId), photos);
    }

    /**
     * Jenis episode yang KONSISTEN dengan outletnya (26 Agu 2026).
     *
     * <p><b>Kenapa disilang-validasi, bukan disimpulkan.</b> Menyimpulkan walk-in dari
     * "{@code outletId} kosong" membuat setiap kehilangan parameter — URL mobile yang
     * tertinggal, payload outbox yang cacat — berubah menjadi penjualan di van yang SAH.
     * Tidak ada satu pun layar yang akan terlihat salah; yang hilang adalah kunjungan itu
     * dari {@code COUNT(DISTINCT outlet_id)} yang menghitung "outlet dikunjungi" di dashboard
     * dan peringkat sales. Kegagalan yang berbunyi jauh lebih murah daripada kegagalan yang
     * menghasilkan dokumen yang benar untuk kejadian yang salah.</p>
     *
     * <p>DDL menegakkan aturan yang sama ({@code activities_walk_in_or_outlet}), tetapi
     * pelanggaran CHECK sampai ke klien sebagai 500 tanpa keterangan apa pun.</p>
     */
    private static ActivityKind requireConsistentKind(CreateActivityRequest request) {
        ActivityKind kind = request.kind() == null ? ActivityKind.OUTLET_VISIT : request.kind();
        boolean punyaOutlet = request.outletId() != null;

        if (kind == ActivityKind.WALK_IN && punyaOutlet) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Penjualan walk-in tidak menempel pada outlet mana pun; buang outletId "
                            + "atau catat ini sebagai kunjungan outlet");
        }
        if (kind == ActivityKind.OUTLET_VISIT && !punyaOutlet) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Kunjungan outlet wajib menyebut outletId; untuk penjualan di depan van "
                            + "kirim kind WALK_IN");
        }
        return kind;
    }

    @Override
    @Transactional
    public List<ActivityPhotoResponse> addPhotos(UUID activityId, AddActivityPhotosRequest request,
                                                 UUID salesUserId) {
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Kunjungan " + activityId + " tidak ditemukan"));

        // Sama seperti trip milik orang lain: yang bukan miliknya tidak diakui ada.
        if (!salesUserId.equals(activity.getSalesUserId())) {
            throw new ResourceNotFoundException("Kunjungan " + activityId + " tidak ditemukan");
        }
        /*
         * Kunjungan yang sudah DIBATALKAN tak menerima apa pun lagi — menambahkan bukti pada
         * catatan yang dinyatakan keliru hanya melahirkan foto tak bertuan. Yang COMPLETED
         * tetap boleh: sales kerap memotret etalase sesudah pamit, dan menolaknya membuang
         * bukti yang sah hanya karena urutan ketukan jarinya.
         */
        if (activity.getStatus() == ActivityStatus.CANCELED) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Kunjungan sudah dibatalkan; foto tidak bisa ditambahkan");
        }

        fileStorageClient.validateUrls(FileKind.ACTIVITY, activity.getTripId(), request.photoUrls());

        LocalDateTime capturedAt = request.capturedAt() == null
                ? LocalDateTime.now() : request.capturedAt();
        return savePhotos(activity, request.photoUrls(), request.caption(), capturedAt).stream()
                .map(ActivityServiceImpl::toResponse)
                .toList();
    }

    private List<ActivityPhoto> savePhotos(Activity activity, List<String> urls, String caption,
                                        LocalDateTime capturedAt) {
        if (urls == null || urls.isEmpty()) {
            return List.of();
        }
        List<ActivityPhoto> photos = urls.stream().map(url -> {
            ActivityPhoto photo = new ActivityPhoto();
            photo.setActivity(activity);
            photo.setPhotoUrl(url);
            photo.setCaption(caption);
            photo.setCapturedAt(capturedAt);
            return photo;
        }).toList();
        return photoRepository.saveAll(photos);
    }

    /**
     * Efek samping check-in: isi koordinat outlet yang masih kosong dari GPS sales
     * (D13–D16).
     *
     * <p><b>Kegagalannya DITELAN, tetapi tidak diam-diam</b> — dicatat log dengan
     * {@code outletId} yang jelas. Check-in adalah aksi utama sales di depan pemilik toko;
     * menggagalkannya demi master data berarti kunjungan yang sah tidak tercatat. Log ini
     * satu-satunya jejak yang akan dipunyai kalau kelak ada yang bertanya kenapa sebuah
     * outlet masih tanpa koordinat padahal sudah berkali-kali dikunjungi.</p>
     *
     * <p><b>Yang memutuskan mengisi atau tidak adalah modul MASTER</b>, bukan di sini —
     * lihat {@code OutletClient.fillCoordinatesIfEmpty}. Membaca-lalu-menulis dari sisi ini
     * membuat dua check-in yang hampir bersamaan sama-sama membaca "kosong".</p>
     *
     * <p>Berlaku juga untuk {@code serviceType = CLOSED}: sales tetap berdiri di depan
     * tokonya, dan larangan transaksi pada kunjungan CLOSED TIDAK mencakup pengisian ini —
     * ia bukan transaksi.</p>
     */
    private void fillOutletCoordinates(Activity activity) {
        if (activity.getCheckInLat() == null || activity.getCheckInLng() == null) {
            return;
        }
        try {
            outletClient.fillCoordinatesIfEmpty(activity.getOutletId(),
                    activity.getCheckInLat(), activity.getCheckInLng());
        } catch (RuntimeException e) {
            log.warn("Koordinat outlet {} gagal diisi dari check-in {}: {}",
                    activity.getOutletId(), activity.getId(), e.toString());
        }
    }

    private String salesName(UUID salesUserId) {
        return labeler.userNames(Set.of(salesUserId)).get(salesUserId);
    }

    private static ActivityResponse toResponse(Activity activity, String outletName,
                                            String salesUserName, List<ActivityPhoto> photos) {
        return new ActivityResponse(activity.getId(), activity.getTripId(),
                activity.getKind(), activity.getServiceType(),
                activity.getOutletId(), outletName, activity.getSalesUserId(), salesUserName,
                activity.getStatus(), activity.getCheckInAt(),
                activity.getCheckInLat(), activity.getCheckInLng(),
                activity.getCompletedAt(), activity.getCanceledAt(),
                activity.getCancelReason(), activity.getNotes(),
                photos.stream().map(ActivityServiceImpl::toResponse).toList(),
                activity.getCreatedTz());
    }

    private static ActivityPhotoResponse toResponse(ActivityPhoto photo) {
        return new ActivityPhotoResponse(photo.getId(), photo.getPhotoUrl(),
                photo.getCaption(), photo.getCapturedAt());
    }
}
