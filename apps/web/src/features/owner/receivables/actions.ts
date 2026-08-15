"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, Receipt } from "@anekasnack/types";
import { officeReceiptCreateSchema } from "@anekasnack/contracts";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { searchOutletsView } from "./api/views";
import { toOfficePaymentPayload } from "./form";
import type { OfficePaymentFormValues } from "./types";

/**
 * Pemasok `fetcher` combobox outlet pada toolbar Piutang.
 *
 * Server Action, bukan route BFF baru: ia dipanggil dari komponen klien saat pengguna
 * mengetik, dan lewat sini cookie sesi ikut apa adanya tanpa perlu endpoint tambahan.
 * Daftar kosong saat gagal — dropdown yang tak bisa memuat sudah cukup jelas lewat
 * keadaan kosongnya, dan melempar di tengah ketikan akan menjatuhkan seluruh toolbar.
 *
 * `COMBOBOX_PAGE_SIZE` diimpor dari `@/shared/lib/combobox` (modul MURNI), bukan dari
 * `@/shared/ui/combobox`: nilai yang diekspor modul `"use client"` tidak sampai utuh ke
 * Server Action, sehingga `size` tak jadi dikirim dan endpoint memakai default 20. Bug
 * itu pernah lolos ke layar dan baru terlihat saat popover dibuka.
 *
 * Sampai 14 Agu 2026 ini satu-satunya isi berkas — layar Piutang memang baca-saja. Dua
 * mutasi di bawahnya masuk 15 Agu 2026.
 */
export async function searchOutletsAction(search: string): Promise<ComboboxPage> {
  const res = await searchOutletsView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((outlet) => ({ value: outlet.id, label: outlet.name })),
    total: res.data.metadata.totalElements,
  };
}

/**
 * Hasil mutasi kuitansi.
 *
 * `code` ikut dibawa — bukan hanya pesan — supaya dialog bisa MEMBEDAKAN penolakan yang
 * layak diulang dari yang tidak. Yang paling nyata: `RECEIPT_ALREADY_VOID` (kuitansi sudah
 * dibatalkan sesi lain) tak akan pernah berhasil pada percobaan kedua, jadi dialognya
 * mematikan tombol alih-alih mengundang owner menekannya lagi. Mencocokkan string pesan
 * untuk itu akan pecah begitu backend memperhalus kalimatnya.
 *
 * `fieldErrors` dibaca dari `errors.fields`, BUKAN dari `errors.code` — keduanya sempat
 * berbagi ruang dan itu pecah pada entitas yang punya field bernama `code`.
 */
export type ActionResult =
  | { ok: true; receipt?: Receipt }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return {
    ok: false,
    error: messageFor(res),
    code: errorCodeOf(res),
    fieldErrors: fieldErrorsOf(res),
  };
}

/**
 * Halaman yang basi begitu sebuah kuitansi lahir atau dibatalkan.
 *
 * Ketiganya membaca angka piutang yang sama dari endpoint yang berbeda, jadi menyegarkan
 * satu saja meninggalkan dua layar yang memajang tunggakan yang sudah lunas — persis
 * keluhan yang melahirkan fitur ini.
 */
function revalidateReceivables(outletId: string): void {
  revalidatePath("/owner/receivables");
  revalidatePath(`/owner/receivables/${outletId}`);
  // Halaman detail outlet memajang kartu piutang dari `GET /receivables?outletId=`.
  revalidatePath(`/owner/outlets/${outletId}`);
}

/**
 * Catat pembayaran yang masuk LANGSUNG ke owner (`POST /receipts/office`).
 *
 * Payloadnya TANPA `tripId` dan TANPA `evidenceUrls`. Yang pertama karena kuitansi ini
 * justru lahir saat tak ada trip; yang kedua karena backend belum punya penyimpanan
 * berkas (T-13) — alasan lengkapnya di `form.ts`.
 *
 * **`selectedInvoiceIds` dikirim, `allocations` TIDAK.** Pembagian uang ke tiap invoice
 * (FIFO, tertua dulu) diputuskan SERVER. Dialog memang memajang perkiraannya supaya owner
 * tahu akibatnya sebelum menekan Simpan, tapi mengirim perkiraan itu sebagai perintah
 * akan menjadikan layar sumber kebenaran kedua atas pembagian uang — dan selisihnya
 * mendarat di invoice yang salah tanpa ada yang terlihat gagal.
 */
export async function recordOfficePaymentAction(input: {
  outletId: string;
  selectedInvoiceIds: string[];
  values: OfficePaymentFormValues;
  /** Zona PERANGKAT owner; dibaca di klien sebab Server Action berjalan di server UTC. */
  timeZone: string;
}): Promise<ActionResult> {
  const payload = toOfficePaymentPayload(
    input.values,
    input.outletId,
    input.selectedInvoiceIds,
    input.timeZone,
  );

  /*
   * Gerbang TERAKHIR sebelum uang dikirim, memakai skema yang sama dengan yang
   * mendefinisikan kontraknya (`@anekasnack/contracts` §8.5a) — bukan aturan kedua.
   *
   * `form.ts` sudah menolak isian yang salah, dan pemeriksaan ini seharusnya tidak pernah
   * gagal. Itu justru sebabnya ia ada: dialog bisa berubah, `values` bisa datang dari
   * pemanggil lain kelak, dan yang membedakan "kuitansi kantor" dari "kuitansi lapangan"
   * hanyalah bentuk payload-nya. Tanpa gerbang ini, satu-satunya penjaga bentuk itu adalah
   * ingatan orang yang menyunting formnya berikutnya.
   *
   * Ia juga yang membuat skemanya tidak jadi kode mati: dua tempat memegang aturan yang
   * sama hanya aman selama salah satunya benar-benar dijalankan.
   */
  const parsed = officeReceiptCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Data pembayaran tidak lengkap. Periksa kembali isian nominal dan referensi.",
    };
  }

  const res = await serverApiSend<Receipt>("/api/receipts/office", "POST", parsed.data);
  if (!res.success) return failureOf(res);

  revalidateReceivables(input.outletId);
  return { ok: true, receipt: res.data ?? undefined };
}

/**
 * Batalkan penerimaan uang yang salah dicatat (`POST /receipts/{id}/void`).
 *
 * `outletId` diterima sebagai argumen semata-mata untuk menyegarkan halaman yang benar —
 * ia TIDAK ikut dikirim. Backend menentukan sendiri outlet mana yang terdampak dari
 * kuitansinya, dan mengirimkannya dari layar hanya menambah nilai yang bisa bertentangan.
 *
 * `reason` WAJIB dan sudah ditegakkan di dialog. Void tidak menggerakkan stok, jadi
 * penyalahgunaannya tak tertangkap opname van mana pun; alasannya adalah satu-satunya
 * keterangan yang tertinggal saat rekonsiliasi mempertanyakan setoran yang menyusut.
 */
export async function voidReceiptAction(
  receiptId: string,
  outletId: string,
  reason: string,
): Promise<ActionResult> {
  const res = await serverApiSend<Receipt>(`/api/receipts/${receiptId}/void`, "POST", {
    reason: reason.trim(),
  });
  if (!res.success) return failureOf(res);

  revalidateReceivables(outletId);
  return { ok: true };
}
