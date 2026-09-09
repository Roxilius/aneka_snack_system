package com.anekasnack.master.client;

import java.util.UUID;

/**
 * Potret golongan harga untuk modul lain — id beserta LABEL-nya, bukan isinya.
 *
 * <p>Sengaja berbeda dari {@link PriceCodeItemClientResponse} yang membawa harga per
 * (price code, produk): yang ini dipakai untuk MEMILIH sebuah golongan di form outlet baru,
 * jadi yang dibutuhkan hanya nama yang bisa dibaca orang. Menumpangkan keduanya di satu
 * record akan mengirim seluruh daftar harga hanya demi mengisi sebuah dropdown.</p>
 */
public record PriceCodeClientResponse(UUID id, String code, String name) {
}
