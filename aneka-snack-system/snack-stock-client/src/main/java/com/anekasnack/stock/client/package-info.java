/**
 * Kontrak publik domain {@code stock}: interface client + DTO (Java {@code record}).
 * Satu-satunya package domain stock yang boleh diakses modul domain lain
 * (PDD 2.4.1); implementasinya disembunyikan di modul {@code snack-stock}.
 *
 * <p>Sejak 12 Agu 2026 package ini juga menampung <b>enum katalog</b> yang dipakai bersama —
 * {@link StockCondition}, {@link StockMovementType}, {@link StockMovementRef},
 * {@link StockLocationType}, {@link TitipPlaceKind} — dan satu helper murni
 * {@link PackingListAggregation}. Semuanya pindah ke sini saat modul trip mulai MENERBITKAN
 * mutasi stok sendiri: pemanggil harus bisa menyebut jenis mutasi yang dimintanya dan
 * memeriksa tipe lokasi sebelum bertindak, dan alternatifnya — menerima String — memindahkan
 * salah ketik dari waktu kompilasi ke 500 saat runtime.</p>
 */
package com.anekasnack.stock.client;
