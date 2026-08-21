"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DatePicker } from "@/shared/ui/date-picker";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/lib/cn";
import {
  PERFORMANCE_PERIODS,
  PERFORMANCE_PERIOD_LABEL,
  buildPerformanceHref,
  hasNonDefaultPerformanceQuery,
  usesCustomRange,
  type PerformanceQuery,
} from "../params";

/**
 * Pemilih periode: tiga preset + rentang sendiri (§14.5, FR-PERF-02 AC-1).
 *
 * Presetnya `Link`, bukan state klien — periodenya ada di URL sehingga bisa dibagikan,
 * kembali lewat tombol Back, dan dimuat SSR tanpa fetch kedua. Pola yang sama dengan
 * `PeriodTabs` dashboard; yang berbeda hanya himpunan presetnya, dan itu disengaja
 * (§14.5 memakai `week`, dashboard memakai `year`).
 *
 * Rentang sendiri MENIADAKAN preset dan sebaliknya — keduanya tidak pernah hidup
 * bersamaan di URL. Backend mendahulukan rentang bila keduanya datang, jadi tab yang
 * tetap tersorot sementara rentang yang berlaku akan menampilkan periode yang tidak
 * sedang dipakai.
 *
 * **Ujung yang baru separuh terisi ditahan di klien, bukan dibuang.** Rentang parsial
 * memang tidak boleh dikirim — mengisi ujung yang hilang berarti memotong laporan di
 * tanggal yang tidak diminta siapa pun — tetapi kalau tanggal pertama yang dipilih tidak
 * disimpan di mana pun, ia lenyap seketika: URL menolaknya (`parsePerformanceQuery`
 * membuang rentang yang tak lengkap), dan isian membaca nilainya DARI URL. Akibatnya
 * pemilih tanggal tampak mati — setiap klik seolah tidak melakukan apa-apa. Draf lokal di
 * bawah ini yang menahannya sampai ujung kedua terisi; barulah rentangnya masuk URL.
 */
export function PerformanceToolbar({ query }: { query: PerformanceQuery }) {
  const router = useRouter();
  const custom = usesCustomRange(query);

  /**
   * Draf ujung rentang. Diselaraskan ulang saat URL berubah — pola "sesuaikan state saat
   * render" React, bukan `useEffect`: berpindah preset atau menekan Back harus
   * mengosongkan isian, dan menunggu efek berjalan membuat isian sempat memajang rentang
   * yang sudah tidak berlaku.
   */
  const [synced, setSynced] = useState({ from: query.dateFrom, to: query.dateTo });
  const [draft, setDraft] = useState({ from: query.dateFrom, to: query.dateTo });
  if (synced.from !== query.dateFrom || synced.to !== query.dateTo) {
    setSynced({ from: query.dateFrom, to: query.dateTo });
    setDraft({ from: query.dateFrom, to: query.dateTo });
  }

  /**
   * Simpan pilihan, lalu kirim HANYA bila kedua ujungnya lengkap.
   *
   * Mengosongkan salah satu ujung saat rentang sedang berlaku mengembalikan layar ke
   * preset — kalau tidak, pengguna terkunci pada rentang yang sedang ia coba batalkan.
   */
  const pick = (next: { from: string; to: string }) => {
    setDraft(next);

    if (next.from && next.to && next.to >= next.from) {
      router.push(buildPerformanceHref(query, { dateFrom: next.from, dateTo: next.to }), {
        scroll: false,
      });
      return;
    }
    if (custom) {
      router.push(buildPerformanceHref(query, { period: query.period }), { scroll: false });
    }
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div
        role="tablist"
        aria-label="Periode penilaian"
        className="flex gap-0.5 rounded-md border border-border bg-muted p-0.5"
      >
        {PERFORMANCE_PERIODS.map((p) => {
          const active = !custom && p === query.period;
          return (
            <Link
              key={p}
              href={buildPerformanceHref(query, { period: p })}
              role="tab"
              aria-selected={active}
              scroll={false}
              className={cn(
                "min-h-9 flex-1 rounded-[0.3rem] px-3 py-2 text-center text-xs whitespace-nowrap transition-colors sm:text-[0.8rem]",
                active
                  ? "bg-card font-semibold text-primary-strong shadow-xs"
                  : "text-muted-foreground hover:text-primary-strong",
              )}
            >
              {PERFORMANCE_PERIOD_LABEL[p]}
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="perf-from" className="text-[0.7rem] text-hint">
            Dari tanggal
          </label>
          <DatePicker
            id="perf-from"
            value={draft.from}
            max={draft.to || undefined}
            onChange={(value) => pick({ from: value, to: draft.to })}
            placeholder="Pilih tanggal"
            ariaLabel="Awal rentang penilaian"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="perf-to" className="text-[0.7rem] text-hint">
            Sampai tanggal
          </label>
          <DatePicker
            id="perf-to"
            value={draft.to}
            min={draft.from || undefined}
            onChange={(value) => pick({ from: draft.from, to: value })}
            placeholder="Pilih tanggal"
            ariaLabel="Akhir rentang penilaian"
          />
        </div>
        {hasNonDefaultPerformanceQuery(query) ? (
          <Button asChild variant="ghost" size="sm">
            <Link href="/owner/performance" scroll={false}>
              Setel ulang
            </Link>
          </Button>
        ) : null}

        {/*
          Rentang parsial sengaja belum mengubah apa pun. Tanpa kalimat ini, layar yang
          tidak bergerak setelah satu tanggal dipilih terbaca sebagai isian yang rusak —
          bukan sebagai isian yang masih menunggu ujung keduanya.
        */}
        {Boolean(draft.from) !== Boolean(draft.to) ? (
          <p className="w-full text-[0.7rem] text-hint sm:w-auto">
            Isi kedua tanggal untuk memakai rentang sendiri.
          </p>
        ) : null}
      </div>
    </div>
  );
}
