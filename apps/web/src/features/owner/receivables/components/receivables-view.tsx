import type { ReceivableAgingPage } from "@anekasnack/types";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { toSummaryView } from "../selectors";
import { type ReceivablesQuery } from "../params";
import { ReceivablesPagination } from "./receivables-pagination";
import { ReceivablesSummary } from "./receivables-summary";
import { ReceivablesTable } from "./receivables-table";
import { ReceivablesToolbar } from "./receivables-toolbar";

/**
 * Perakit layar Piutang & Umur Utang (UC-O-20). BACA-SAJA: tak ada panel geser, dialog
 * konsekuensi, maupun Server Action pengubah data — seluruh keadaannya (empat saringan +
 * halaman) hidup di URL.
 *
 * Bukan komponen klien: satu-satunya bagian yang butuh interaksi adalah toolbar, dan ia
 * sudah menandai dirinya `"use client"` sendiri. Menaikkan `"use client"` ke perakit akan
 * menyeret tabel, rekap, dan paginasi — yang seluruhnya hanya merender teks — ikut ke
 * bundel browser (pola `forecast-view.tsx`).
 *
 * **Rekap datang UTUH dari `page.summary`, tidak dirakit dari `page.content`.** Amplop
 * `{ content, summary }` memang dibuat begitu (§13.1a): backend menghitung rekapnya di
 * database atas SELURUH hasil saringan. Menjumlahkan baris yang tampil akan melaporkan 20
 * outlet teratas sebagai total se-perusahaan, dan tak ada yang terlihat rusak — angkanya
 * justru cocok dengan yang terbaca di layar.
 */
export function ReceivablesView({
  page,
  query,
  selectedOutlet,
}: {
  page: ReceivableAgingPage;
  query: ReceivablesQuery;
  /** Label outlet yang sedang disaring — URL hanya menyimpan idnya. */
  selectedOutlet?: ComboboxOption;
}) {
  return (
    <div className="flex flex-col gap-4">
      <ReceivablesToolbar
        query={query}
        selectedOutlet={selectedOutlet}
        totalElements={page.content.metadata.totalElements}
      />

      <ReceivablesSummary summary={toSummaryView(page.summary)} />

      <ReceivablesTable rows={page.content.content} query={query} />

      <ReceivablesPagination metadata={page.content.metadata} query={query} />
    </div>
  );
}
