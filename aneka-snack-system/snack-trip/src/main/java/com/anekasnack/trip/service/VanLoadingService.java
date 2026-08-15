package com.anekasnack.trip.service;

import com.anekasnack.trip.model.CreateVanLoadingRequest;
import com.anekasnack.trip.model.VanLoadingResponse;

import java.util.List;
import java.util.UUID;

/** Muat van: packing list gudang → van (API_CONTRACT §6.1). */
public interface VanLoadingService {

    /**
     * POST /trips/{id}/van-loadings.
     *
     * <p>Side effect: movement {@code TRANSFER} agregat OUT gudang → IN van, dan trip
     * berpindah ke {@code IN_PROGRESS} bila sebelumnya {@code PLANNED}.</p>
     */
    VanLoadingResponse create(UUID tripId, CreateVanLoadingRequest request, UUID actorId);

    /**
     * GET /trips/{id}/van-loadings — riwayat muat sebuah trip, terbaru dulu.
     *
     * <p>Ada karena saldo stok van TIDAK bisa menjawab pertanyaan yang diajukan gudang:
     * movement diagregasi per (produk, kondisi), sehingga "178 pcs sanjai" tak lagi
     * menyebutkan bahwa itu berasal dari Kardus A dan Kardus B. Label kemasan justru
     * alasan packing list ada — ia yang dicocokkan orang terhadap barang fisik.</p>
     *
     * <p>Tanpa halaman, dan itu disengaja: satu trip punya segelintir dokumen muat
     * (muat awal + susulan), bukan daftar yang bisa tumbuh tanpa batas.</p>
     */
    List<VanLoadingResponse> list(UUID tripId);
}
