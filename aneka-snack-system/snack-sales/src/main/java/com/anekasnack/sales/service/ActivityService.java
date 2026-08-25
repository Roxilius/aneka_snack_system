package com.anekasnack.sales.service;

import com.anekasnack.sales.model.ActivityPhotoResponse;
import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.model.AddActivityPhotosRequest;
import com.anekasnack.sales.model.CreateActivityRequest;

import java.util.List;
import java.util.UUID;

/**
 * Sisi TULIS kunjungan sales (API_CONTRACT §7.1–§7.2) — melunasi bagian pertama
 * TECH_DEBT T-2.
 *
 * <p><b>Tidak ada method "tutup kunjungan" di sini.</b> Yang menutup kunjungan adalah
 * {@code POST /checkout} (§10.A.1) — satu pintu, sesuai UC-S-14. {@code POST
 * /activities/{id}/complete} yang sempat tertulis di §7.3 DICABUT 21 Agu 2026: dua endpoint
 * yang menghasilkan status yang sama berarti dua tempat yang harus mengurus akibat yang
 * sama, dan yang satu pasti tertinggal saat aturannya bertambah.</p>
 */
public interface ActivityService {

    /**
     * Check-in — kunjungan baru (§7.1).
     *
     * @param salesUserId pelaku, dari TOKEN. Tidak pernah dari body: kunjungan adalah bukti
     *                    siapa mendatangi siapa, dan pelaku yang bisa diketik klien membuat
     *                    bukti itu tak berarti apa-apa.
     */
    ActivityResponse checkIn(CreateActivityRequest request, UUID salesUserId);

    /**
     * Tambah foto pada kunjungan yang SUDAH ada (§7.2) — untuk yang dipotret sesudah
     * check-in. Foto saat tiba ikut di body check-in.
     */
    List<ActivityPhotoResponse> addPhotos(UUID activityId, AddActivityPhotosRequest request,
                                        UUID salesUserId);
}
