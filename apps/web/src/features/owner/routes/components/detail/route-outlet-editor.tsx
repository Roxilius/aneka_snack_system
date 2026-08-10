"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { AlertCircle, ChevronDown, ChevronUp, Loader2, MapPin, X } from "lucide-react";
import type { Route } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/shared/ui/combobox";
import type { ComboboxOption, ComboboxPage } from "@/shared/lib/combobox";
import { cn } from "@/shared/lib/cn";
import { saveRouteOutletsAction, searchOutletsAction } from "../../actions";
import {
  append,
  countChanges,
  initialDraft,
  moveDown,
  moveUp,
  removeAt,
  toOutletsPayload,
} from "../../selectors";
import { RouteDetailHeader } from "./route-detail-header";
import type { RouteDraftItem } from "../../types";

/**
 * Penyusun urutan kunjungan satu rute.
 *
 * Tiga keputusan yang menentukan bentuknya:
 *
 * 1. Urutan disunting sebagai POSISI (naik/turun), bukan dengan mengetik angka. Angka
 *    yang diketik sendiri selalu bisa bentrok atau bolong, dan yang sebenarnya ingin
 *    dinyatakan owner adalah "toko ini disinggahi sebelum toko itu".
 * 2. Perubahan tertahan sebagai DRAF; satu tombol mengirim `POST /{id}/outlets` sekali.
 *    Menyimpan per baris berarti belasan permintaan yang bisa gagal separuh jalan, dan
 *    meninggalkan rute yang setengah urutan lama setengah baru.
 * 3. `sequenceOrder` DIHITUNG ULANG 1..n saat simpan (`toOutletsPayload`) — bukan
 *    diwarisi dari angka tersimpan. Alasan lengkapnya ada di `selectors.ts`.
 *
 * Header ikut dirender di sini, bukan di page, karena tautan kembalinya perlu
 * MENANYAKAN draf yang belum disimpan sebelum meninggalkan halaman.
 */
export function RouteOutletEditor({
  route,
  canUpdate,
}: {
  route: Route;
  canUpdate: boolean;
}) {
  const saved = useMemo(() => initialDraft(route), [route]);

  const [draft, setDraft] = useState<RouteDraftItem[]>(saved);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Setelah Simpan berhasil, RSC memuat ulang rute — draf ikut disetel ke keadaan
  // tersimpan yang baru, sehingga bar aksi menghilang alih-alih terus menyatakan
  // "2 perubahan belum disimpan" untuk perubahan yang sudah tersimpan.
  useEffect(() => setDraft(saved), [saved]);

  const changes = countChanges(draft, saved);

  /**
   * Peringatan saat menavigasi keluar dengan draf tersisa. `beforeunload` hanya
   * menangkap tutup-tab/refresh — navigasi di dalam aplikasi ditangani konfirmasi pada
   * tautan kembali di header. Keduanya perlu; yang ini menutup jalur yang paling mudah
   * membuat pekerjaan menyusun belasan outlet hilang tanpa sepatah kata.
   */
  useEffect(() => {
    if (changes === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changes]);

  const confirmLeave = useCallback(() => {
    if (changes === 0) return true;
    return window.confirm(
      `Ada ${changes} perubahan urutan yang belum disimpan. Tinggalkan halaman ini?`,
    );
  }, [changes]);

  /**
   * Outlet yang SUDAH ada di draf disaring dari dropdown — bukan ditawarkan lalu
   * ditolak. Penyaringan terjadi di sini, setelah hasil server datang, karena yang tahu
   * isi draf hanya komponen ini; `total` dibiarkan apa adanya supaya baris "persempit
   * pencarian" tetap jujur tentang berapa yang ada di server.
   */
  const fetchOutlets = useCallback(
    async (search: string): Promise<ComboboxPage> => {
      const page = await searchOutletsAction(search);
      const dipakai = new Set(draft.map((item) => item.outletId));
      return { ...page, options: page.options.filter((o) => !dipakai.has(o.value)) };
    },
    [draft],
  );

  const addOutlet = (option: ComboboxOption | null) => {
    if (!option) return;
    setError(null);
    setDraft((prev) => append(prev, option));
  };

  const reset = () => {
    setError(null);
    setDraft(saved);
  };

  const save = () => {
    setError(null);
    startTransition(async () => {
      const result = await saveRouteOutletsAction(route.id, toOutletsPayload(draft));
      if (!result.ok) setError(result.error);
    });
  };

  const disabled = !canUpdate || pending;

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <RouteDetailHeader route={route} canUpdate={canUpdate} onLeave={confirmLeave} />

      {canUpdate ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tambah-outlet" className="text-sm font-medium">
            Tambah outlet ke rute
          </label>
          <Combobox
            id="tambah-outlet"
            // Selalu kosong: ini bukan isian "outlet terpilih" melainkan tombol tambah —
            // setelah dipilih, outletnya pindah ke daftar di bawah dan dropdown siap lagi.
            value=""
            fetcher={fetchOutlets}
            onChange={addOutlet}
            disabled={disabled}
            placeholder="Pilih outlet…"
            searchPlaceholder="Ketik nama outlet…"
            emptyText="Tidak ada outlet yang cocok — atau semuanya sudah masuk rute."
            ariaLabel="Tambah outlet ke rute"
            className="sm:max-w-md"
          />
          <p className="text-xs text-hint">
            Outlet yang sudah ada di rute ini tidak muncul lagi di daftar pilihan.
          </p>
        </div>
      ) : null}

      {draft.length === 0 ? (
        <EmptyState canUpdate={canUpdate} />
      ) : (
        <ol className="flex flex-col gap-2">
          {draft.map((item, index) => (
            <li
              key={item.outletId}
              className="flex items-center gap-3 rounded-lg border border-border bg-card p-3"
            >
              {/* Nomor urut = posisi TAMPILAN, dan itu pula yang dikirim saat simpan. */}
              <span
                aria-hidden
                className="tabular inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium"
              >
                {index + 1}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {/* Outlet terhapus: barisnya TETAP ada — urutannya bagian dari rute. */}
                  {item.outletName ?? "Outlet tidak dikenal"}
                </span>
                <span className="text-xs text-muted-foreground">
                  Kunjungan ke-{index + 1} dari {draft.length}
                </span>
              </span>

              {canUpdate ? (
                <span className="flex shrink-0 items-center gap-1">
                  <IconButton
                    label={`Naikkan ${item.outletName ?? "outlet"}`}
                    // Di baris pertama TIDAK melingkar ke bawah — tombolnya dimatikan
                    // supaya tak ada klik yang tampak tak berefek.
                    disabled={disabled || index === 0}
                    onClick={() => setDraft((prev) => moveUp(prev, index))}
                  >
                    <ChevronUp className="size-4" />
                  </IconButton>
                  <IconButton
                    label={`Turunkan ${item.outletName ?? "outlet"}`}
                    disabled={disabled || index === draft.length - 1}
                    onClick={() => setDraft((prev) => moveDown(prev, index))}
                  >
                    <ChevronDown className="size-4" />
                  </IconButton>
                  <IconButton
                    label={`Keluarkan ${item.outletName ?? "outlet"} dari rute`}
                    disabled={disabled}
                    onClick={() => setDraft((prev) => removeAt(prev, index))}
                    destructive
                  >
                    <X className="size-4" />
                  </IconButton>
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      {canUpdate ? (
        <SaveBar
          changes={changes}
          pending={pending}
          error={error}
          onReset={reset}
          onSave={save}
        />
      ) : null}
    </div>
  );
}

/** Target sentuh ~44px: tombol naik/turun dipakai berkali-kali di layar 390px. */
function IconButton({
  label,
  disabled,
  onClick,
  destructive = false,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  destructive?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn("size-11 sm:size-9", destructive && "text-danger-strong hover:text-danger-strong")}
    >
      {children}
    </Button>
  );
}

/**
 * Rute tanpa outlet BUKAN kerusakan: mengeluarkan seluruh outlet adalah perintah yang
 * sah, dan rute yang baru dibuat memang lahir kosong. Kalimatnya menyebut apa yang
 * harus dilakukan, bukan sekadar "tidak ada data".
 */
function EmptyState({ canUpdate }: { canUpdate: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-card px-6 py-10 text-center">
      <MapPin aria-hidden className="size-8 text-muted-foreground" />
      <p className="text-sm font-medium">Rute ini belum punya outlet</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        {canUpdate
          ? "Tambahkan outlet lewat pilihan di atas, lalu susun urutannya sesuai jalur yang ditempuh van."
          : "Belum ada outlet yang dijadwalkan disinggahi lewat rute ini."}
      </p>
    </div>
  );
}

/**
 * Bar aksi menempel di BAWAH layar (`sticky`) dan menyebut BERAPA perubahan.
 * "Ada perubahan" saja tidak memberi tahu owner apakah ia memindahkan satu outlet atau
 * tak sengaja mengeluarkan sepuluh.
 */
function SaveBar({
  changes,
  pending,
  error,
  onReset,
  onSave,
}: {
  changes: number;
  pending: boolean;
  error: string | null;
  onReset: () => void;
  onSave: () => void;
}) {
  const dirty = changes > 0;

  return (
    <div
      className={cn(
        "sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-border bg-card/95 px-4 py-3 backdrop-blur",
        "lg:-mx-6 lg:flex-row lg:items-center lg:justify-between lg:px-6",
      )}
    >
      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 text-sm text-danger-strong lg:items-center"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 lg:mt-0" />
          {error}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {dirty ? (
            <>
              <span className="tabular font-medium text-foreground">{changes}</span> perubahan
              belum disimpan
            </>
          ) : (
            "Semua perubahan tersimpan"
          )}
        </p>
      )}

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1 lg:flex-none"
          onClick={onReset}
          disabled={!dirty || pending}
        >
          Batalkan
        </Button>
        <Button
          type="button"
          className="flex-1 lg:flex-none"
          onClick={onSave}
          disabled={!dirty || pending}
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Menyimpan…
            </>
          ) : (
            "Simpan urutan"
          )}
        </Button>
      </div>
    </div>
  );
}
