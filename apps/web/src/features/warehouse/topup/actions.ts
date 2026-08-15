"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, TopupRequest } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, messageFor } from "@/shared/api/errors";

export type ActionResult =
  | { ok: true; request?: TopupRequest }
  | { ok: false; error: string; code?: string };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return { ok: false, error: messageFor(res), code: errorCodeOf(res) };
}

/**
 * Tolak permintaan top-up — SATU-SATUNYA aksi manual pada permintaan.
 *
 * Tidak ada "Penuhi": pemenuhan ADALAH `POST /cargo/shipments` yang menyebut
 * `topupRequestId`, dan statusnya bergerak sendiri (UC-W-13 Alt-A). Tombol yang mengubah
 * status tanpa menerbitkan cargo hanya melaporkan barang terkirim yang masih di gudang.
 *
 * `reason` WAJIB, dan itu bukan formalitas: sales yang berdiri di lapangan dengan van
 * menipis tidak terbantu oleh kata "ditolak" — yang ia butuhkan adalah tahu apakah harus
 * menunggu, meminta lebih sedikit, atau melanjutkan rute tanpa tambahan.
 */
export async function rejectTopupAction(id: string, reason: string): Promise<ActionResult> {
  const trimmed = reason.trim();
  if (!trimmed) return { ok: false, error: "Alasan penolakan wajib diisi." };

  const res = await serverApiSend<TopupRequest>(`/api/topup-requests/${id}/reject`, "POST", {
    reason: trimmed,
  });
  if (!res.success) return failureOf(res);

  revalidatePath("/warehouse/topup-requests");
  return { ok: true, request: res.data ?? undefined };
}
