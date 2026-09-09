package com.anekasnack.master.client;

import java.util.UUID;

/**
 * Potret provinsi untuk modul lain — record standalone, tidak membocorkan entity JPA.
 *
 * <p>{@code code} sengaja TIDAK ikut: satu-satunya pemakainya adalah muatan sinkron, dan
 * layar mobile memilih provinsi lewat namanya. Field yang dikirim tanpa ada yang membacanya
 * hanya memperbesar paket di jaringan lapangan.</p>
 */
public record ProvinceClientResponse(UUID id, String name) {
}
