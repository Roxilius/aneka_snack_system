"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { RECEIVABLE_AGING_BUCKETS, RECEIVABLE_AGING_STATUSES } from "@anekasnack/constants";
import { formatNumber } from "@anekasnack/format";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Combobox } from "@/shared/ui/combobox";
import { DatePicker } from "@/shared/ui/date-picker";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { cn } from "@/shared/lib/cn";
import { searchOutletsAction } from "../actions";
import {
  AGING_BUCKET_LABEL,
  EMPTY_RECEIVABLES_QUERY,
  RECEIVABLE_STATUS_LABEL,
  buildReceivablesHref,
  hasActiveFilter,
  type AgingBucket,
  type AgingStatus,
  type ReceivablesQuery,
} from "../params";

/** Nilai sentinel: Select shadcn tidak menerima `value=""` untuk item. */
const ALL = "__all__";

/**
 * Saringan daftar piutang — SELURUHNYA di URL, supaya hasilnya bisa dikirim ke staf lewat
 * tautan dan tombol Back mengembalikan tampilan yang sama.
 *
 * Keempatnya adalah persis yang dilayani `GET /receivables/aging`. Tidak ada kotak cari
 * teks: endpoint itu menyaring outlet lewat `outletId`, bukan lewat nama, dan kotak cari
 * yang menyaring di layar akan berbohong begitu hasilnya lebih dari satu halaman —
 * jebakan yang sudah dihindari toolbar Trip.
 *
 * `PAID` tidak ada di deretan tab meski ia nilai `Receivable["status"]` yang sah: daftar
 * ini daftar PEKERJAAN, dan outlet lunas memang tidak dibalas endpointnya (E1). Tab yang
 * dijamin selalu kosong hanya mengajari pengguna bahwa layarnya rusak.
 */
export function ReceivablesToolbar({
  query,
  selectedOutlet,
  totalElements,
}: {
  query: ReceivablesQuery;
  /** Label outlet yang sedang disaring — URL hanya menyimpan idnya. */
  selectedOutlet?: ComboboxOption;
  totalElements: number;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const navigate = (patch: Partial<ReceivablesQuery>) => {
    startTransition(() => {
      // `scroll: false` — mengubah saringan bukan berpindah halaman; melompat ke atas
      // membuat owner kehilangan baris yang sedang dilihat.
      router.replace(buildReceivablesHref(query, patch), { scroll: false });
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="tabular font-medium text-foreground">
            {formatNumber(totalElements)}
          </span>{" "}
          outlet berpiutang
        </p>

        {hasActiveFilter(query) ? (
          <Link
            href={buildReceivablesHref(EMPTY_RECEIVABLES_QUERY)}
            scroll={false}
            replace
            className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary-strong hover:underline"
          >
            <X className="size-3.5" />
            Hapus saringan
          </Link>
        ) : null}
      </div>

      {/* Bergulir mendatar HANYA di sini bila sempit — empat tab tidak muat di 390px,
          dan menumpuknya jadi empat baris memakan layar yang dibutuhkan daftar. */}
      <div
        role="tablist"
        aria-label="Status piutang"
        className="-mx-1 flex gap-0.5 overflow-x-auto px-1 py-0.5 sm:mx-0 sm:px-0"
      >
        <div className="flex shrink-0 gap-0.5 rounded-md border border-border bg-muted p-0.5">
          <StatusTab query={query} value="" label="Semua" />
          {RECEIVABLE_AGING_STATUSES.map((status) => (
            <StatusTab
              key={status}
              query={query}
              value={status}
              label={RECEIVABLE_STATUS_LABEL[status]}
            />
          ))}
        </div>
      </div>

      <div className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-outlet" className="text-xs">
            Outlet
          </Label>
          <Combobox
            id="f-outlet"
            value={query.outletId}
            selected={selectedOutlet}
            fetcher={searchOutletsAction}
            onChange={(option) => navigate({ outletId: option?.value ?? "" })}
            placeholder="Semua outlet"
            searchPlaceholder="Cari nama outlet…"
            emptyText="Outlet tidak ditemukan."
            ariaLabel="Saring outlet"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-bucket" className="text-xs">
            Umur piutang
          </Label>
          <Select
            value={query.bucket || ALL}
            onValueChange={(next) =>
              navigate({ bucket: next === ALL ? "" : (next as AgingBucket) })
            }
          >
            <SelectTrigger id="f-bucket" className="w-full">
              <SelectValue placeholder="Semua umur" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Semua umur</SelectItem>
              {RECEIVABLE_AGING_BUCKETS.map((bucket) => (
                <SelectItem key={bucket} value={bucket}>
                  {AGING_BUCKET_LABEL[bucket]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-due" className="text-xs">
            Jatuh tempo sebelum
          </Label>
          {/* `DatePicker`, bukan `<input type="date">`: tampilan bawaan browser
              ditentukan OS dan tak mengikuti token tema. Nilainya STRING `YYYY-MM-DD` —
              bentuk yang dipakai URL dan diterima backend. */}
          <DatePicker
            id="f-due"
            value={query.dueBefore}
            onChange={(next) => navigate({ dueBefore: next })}
            placeholder="Semua tanggal"
            ariaLabel="Saring jatuh tempo sebelum tanggal"
          />
        </div>
      </div>
    </div>
  );
}

function StatusTab({
  query,
  value,
  label,
}: {
  query: ReceivablesQuery;
  value: AgingStatus | "";
  label: string;
}) {
  const active = value === query.status;
  return (
    <Link
      href={buildReceivablesHref(query, { status: value })}
      role="tab"
      aria-selected={active}
      scroll={false}
      replace
      className={cn(
        "min-h-8 shrink-0 rounded-[0.3rem] px-3 py-1.5 text-center text-xs font-medium transition-colors",
        active
          ? "bg-card font-semibold text-primary-strong shadow-xs"
          : "text-muted-foreground hover:text-primary-strong",
      )}
    >
      {label}
    </Link>
  );
}
