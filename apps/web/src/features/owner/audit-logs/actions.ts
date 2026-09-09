"use server";

import type { AuditLogDetail } from "@anekasnack/types";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { getAuditLogView, searchAuditUsersView } from "./api/views";

export type DetailResult =
  | { ok: true; detail: AuditLogDetail }
  | { ok: false; error: string; code?: string };

/**
 * Muat before/after satu baris — dipanggil dialog detail (FR-AUDIT-03).
 *
 * **Server Action, bukan Route Handler.** Satu-satunya Route Handler di `apps/web` adalah
 * jalur BINER unduhan ekspor, yang ada persis karena `<a download>` tak bisa lewat Server
 * Action. Detail audit adalah JSON biasa: lewat sini ia memakai `serverApiGet` yang sama
 * dengan seluruh layar — satu tempat penanganan sesi & galat — dan tidak menambah
 * permukaan URL baru yang izinnya harus dijaga sendiri.
 *
 * **Tidak pernah melempar.** Action yang melempar menjatuhkan seluruh layar daftar,
 * bukan hanya dialognya — dan yang gagal cuma satu baris yang kebetulan diklik.
 */
export async function loadAuditLogDetailAction(id: string): Promise<DetailResult> {
  const res = await getAuditLogView(id);
  if (!res.ok) return { ok: false, error: res.message, code: res.code };
  return { ok: true, detail: res.data };
}

/** Pemasok `fetcher` combobox pelaku — mencari DI SERVER (`shared/ui/combobox`). */
export async function searchAuditUsersAction(search: string): Promise<ComboboxPage> {
  const res = await searchAuditUsersView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((u) => ({
      value: u.id,
      label: u.fullName,
      hint: u.email,
    })),
    total: res.data.metadata.totalElements,
  };
}
