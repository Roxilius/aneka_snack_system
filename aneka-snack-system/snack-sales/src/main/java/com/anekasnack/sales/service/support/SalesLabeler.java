package com.anekasnack.sales.service.support;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Pelabelan LINTAS MODUL untuk seluruh sisi baca modul penjualan: nama outlet, nama
 * pengguna, dan nama produk.
 *
 * <p>Lahir 14 Agu 2026 saat {@code OutletSalesService} dipecah jadi enam service
 * per-dokumen. Sebelumnya ketiga pelabelan ini adalah method privat di satu kelas besar;
 * begitu kelas itu dipecah, menyalinnya ke enam tempat berarti enam salinan aturan yang
 * sama — dan aturannya BUKAN sekadar pemetaan id→nama, melainkan dua keputusan yang mudah
 * dilanggar tanpa sadar (lihat di bawah).</p>
 *
 * <p><b>Semua lewat {@code -Client}, BUKAN join.</b> FK lintas modul disimpan sebagai UUID
 * polos (PDD §2.4.2) supaya schema {@code sales} tidak terkunci ke {@code master}/
 * {@code auth}. Karena itu setiap pelabelan adalah panggilan keluar modul, dan setiap
 * panggilan keluar modul yang dilakukan PER BARIS adalah N+1 yang baru terasa setelah data
 * lapangan menumpuk.</p>
 *
 * <p><b>Dua aturan yang dijaga kelas ini, dan keduanya tak terlihat dari tanda tangannya:</b></p>
 *
 * <ol>
 *   <li><b>Entitas yang sudah dihapus TIDAK menggagalkan pembacaan.</b> Outlet yang
 *       ditutup, produk yang dihapus, dan pengguna yang dinonaktifkan tetap punya dokumen
 *       yang justru perlu terlihat — yang hilang cuma labelnya. Karena itu tak ada satu
 *       pun method di sini yang melempar 404; ketidakhadiran diterjemahkan jadi
 *       {@code null} oleh pemanggil.</li>
 *   <li><b>Koleksi kosong berhenti lebih dulu.</b> {@code in ()} kosong bukan SQL yang
 *       sah, dan halaman tanpa baris sama sekali tidak punya apa pun untuk dilabeli —
 *       memanggil client dengan himpunan kosong adalah permintaan lintas modul yang
 *       jawabannya sudah pasti.</li>
 * </ol>
 */
@Component
@RequiredArgsConstructor
public class SalesLabeler {

    private final OutletClient outletClient;
    private final UserClient userClient;
    private final ProductClient productClient;

    /**
     * Nama satu outlet, atau {@code null} bila outletnya sudah dihapus.
     *
     * <p>Dipakai jalur SATU BARIS saja (mis. {@code GET /activities/{id}}). Untuk daftar,
     * pakai {@link #outletNames(Collection)} — memanggil ini di dalam perulangan adalah
     * N+1 lintas modul yang persis ingin dicegah kelas ini.</p>
     */
    public String outletName(UUID outletId) {
        if (outletId == null) return null;
        return outletClient.getOutlet(outletId)
                .map(OutletClientResponse::name)
                .orElse(null);
    }

    /**
     * Nama beberapa outlet sekaligus.
     *
     * <p>Outlet yang sudah dihapus TIDAK muncul sebagai kunci di peta hasil — pemanggil
     * menerjemahkan ketidakhadiran itu jadi label {@code null}. Sengaja tidak diisi
     * placeholder di sini: yang tahu bagaimana ketiadaan nama harus ditampilkan adalah
     * lapisan response, bukan pelabel.</p>
     */
    public Map<UUID, String> outletNames(Collection<UUID> outletIds) {
        if (outletIds.isEmpty()) return Map.of();
        return outletClient.getOutlets(outletIds).entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().name()));
    }

    /**
     * Nama beberapa pengguna sekaligus (sales yang berkunjung, penerima uang, pembatal
     * kuitansi).
     *
     * <p>Peredam tabrakan {@code (a, b) -> a} bukan hiasan: {@code UserClient} tidak
     * menjanjikan id yang unik dalam balasannya, dan {@code Collectors.toMap} melempar
     * {@code IllegalStateException} pada kunci ganda — kegagalan di jalur BACA hanya
     * karena dua baris yang kebetulan sama.</p>
     */
    public Map<UUID, String> userNames(Collection<UUID> userIds) {
        if (userIds.isEmpty()) return Map.of();
        return userClient.getUsers(userIds).stream()
                .collect(Collectors.toMap(UserClientResponse::id, UserClientResponse::fullName,
                        (a, b) -> a));
    }

    /**
     * Produk untuk SELURUH baris sehalaman, diambil sekali.
     *
     * <p>Mengembalikan {@code ProductClientResponse} utuh, bukan sekadar namanya: baris
     * dokumen menyimpan harga SNAPSHOT-nya sendiri, jadi yang dibutuhkan dari sini memang
     * hanya label — tetapi pemanggil berikutnya yang butuh satuan atau kemasan tak perlu
     * menambah panggilan kedua.</p>
     */
    public Map<UUID, ProductClientResponse> products(Collection<UUID> productIds) {
        if (productIds.isEmpty()) return Map.of();
        return productClient.getProducts(productIds);
    }

    /** Nama produk, atau {@code null} bila produknya sudah dihapus — barisnya tetap ada. */
    public static String productName(Map<UUID, ProductClientResponse> products, UUID productId) {
        ProductClientResponse product = products.get(productId);
        return product == null ? null : product.name();
    }
}
