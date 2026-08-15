package com.anekasnack.sales.service.impl;

import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityPhoto;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.model.ActivityPhotoResponse;
import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.repository.ActivityPhotoRepository;
import com.anekasnack.sales.repository.ActivityRepository;
import com.anekasnack.sales.service.ActivityQueryService;
import com.anekasnack.sales.service.support.SalesLabeler;
import com.anekasnack.sales.service.support.SalesScope;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.sales.service.support.SalesScope.param;

/**
 * Sisi baca kunjungan sales (API_CONTRACT §7).
 *
 * <p>Nama outlet &amp; nama sales dilabeli lewat {@link SalesLabeler} (varian BATCH untuk
 * daftar, varian tunggal hanya untuk {@link #getActivity}) — keduanya lintas modul, dan
 * melabelinya per baris adalah N+1 yang baru terasa setelah data lapangan menumpuk.</p>
 */
@Service
@RequiredArgsConstructor
public class ActivityQueryServiceImpl implements ActivityQueryService {

    private final ActivityRepository activityRepository;
    private final ActivityPhotoRepository photoRepository;
    private final SalesLabeler labeler;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ActivityResponse> listActivities(UUID outletId, UUID tripId,
                                                         ActivityKind kind, ActivityStatus status,
                                                         Pageable pageable) {
        SalesScope.requireAny(param("outletId", outletId), param("tripId", tripId));
        Page<Activity> page = activityRepository.search(outletId, tripId, kind, status, pageable);

        List<UUID> activityIds = page.getContent().stream().map(Activity::getId).toList();
        // `in ()` kosong bukan SQL yang sah — halaman tanpa kunjungan berhenti di sini.
        Map<UUID, List<ActivityPhoto>> photos = activityIds.isEmpty() ? Map.of()
                : photoRepository.findByActivityIdIn(activityIds).stream()
                        .collect(Collectors.groupingBy(photo -> photo.getActivity().getId()));

        // `activities.sales_user_id` NOT NULL di V011, jadi saringan null di bawah tak
        // terjangkau hari ini. Ia dipasang karena akibatnya asimetris bila kolom itu kelak
        // dilonggarkan: id null yang lolos akan dikirim sebagai kunci pencarian lintas
        // modul, dan pada halaman yang SELURUH barisnya begitu, peta hasilnya berbentuk
        // `Map.of()` — sedangkan `Map.of().get(null)` melempar NPE (HashMap kosong tidak).
        Map<UUID, String> salesNames = labeler.userNames(
                page.getContent().stream().map(Activity::getSalesUserId)
                        .filter(Objects::nonNull).collect(Collectors.toSet()));

        // Dilabeli PER BARIS, bukan sekali untuk seluruh halaman: sejak outletId
        // opsional, satu halaman bisa memuat beberapa outlet sekaligus (dan walk-in
        // yang tak punya outlet). Memakai satu nama untuk semua baris akan menempelkan
        // nama outlet yang keliru pada kunjungan milik outlet lain — salah yang tidak
        // terlihat sebagai error, cuma sebagai data yang membingungkan owner.
        Map<UUID, String> outletNames = labeler.outletNames(
                page.getContent().stream().map(Activity::getOutletId)
                        .filter(Objects::nonNull).collect(Collectors.toSet()));

        // `outletId` null (walk-in) TIDAK dicari ke peta: `Map.of()` yang dikembalikan
        // pelabel saat halamannya seluruhnya walk-in melempar NPE pada kunci null.
        return PageResponses.from(page.map(activity -> toResponse(activity,
                activity.getOutletId() == null ? null : outletNames.get(activity.getOutletId()),
                activity.getSalesUserId() == null ? null
                        : salesNames.get(activity.getSalesUserId()),
                photos.getOrDefault(activity.getId(), List.of()))));
    }

    @Override
    @Transactional(readOnly = true)
    public ActivityResponse getActivity(UUID activityId) {
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Kunjungan " + activityId + " tidak ditemukan"));

        // Pelabelan lintas modul: satu baris, jadi panggilan tunggal — bukan versi batch.
        String outletName = labeler.outletName(activity.getOutletId());
        // Penjaga yang sama dengan daftarnya, tapi di sini yang meledak lebih awal:
        // `Set.of(null)` melempar NPE sebelum pelabelnya sempat dipanggil.
        String salesName = activity.getSalesUserId() == null ? null
                : labeler.userNames(Set.of(activity.getSalesUserId()))
                        .get(activity.getSalesUserId());

        return toResponse(activity, outletName, salesName,
                photoRepository.findByActivityIdIn(List.of(activityId)));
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
                photos.stream().map(ActivityQueryServiceImpl::toResponse).toList(),
                activity.getCreatedTz());
    }

    private static ActivityPhotoResponse toResponse(ActivityPhoto photo) {
        return new ActivityPhotoResponse(photo.getId(), photo.getPhotoUrl(),
                photo.getCaption(), photo.getCapturedAt());
    }
}
