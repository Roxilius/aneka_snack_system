/**
 * Constraint Bean Validation yang dipakai lintas modul domain.
 *
 * <p>Ada di modul {@code -client} karena snack-sales, snack-trip, dan snack-stock
 * ketiganya sudah bergantung padanya, sedangkan snack-trip TIDAK bergantung pada
 * {@code snack-platform} (PDD §2.4.1).</p>
 */
package com.anekasnack.platform.client.validation;
