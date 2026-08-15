"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertCircle, Loader2, Lock } from "lucide-react";
import type { Trip, TripSummary } from "@anekasnack/types";
import { depositVariance } from "@anekasnack/calc";
import { formatCurrency } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NumericInput } from "@/shared/ui/numeric-input";
import { cn } from "@/shared/lib/cn";
import { closeTripAction, loadTripSummaryAction } from "../actions";
import { deviceTimeZone, parseCashDeposited } from "../form";

/**
 * Tutup trip — DIALOG KONSEKUENSI, bukan panel.
 *
 * Ia mengubah status permanen dan menerbitkan dokumen ber-`TR-…`; panel geser yang bisa
 * ditutup dengan Esc di tengah pengisian memperlakukannya seperti sunting biasa.
 *
 * Yang WAJIB ada di sini: setoran SEHARUSNYA menurut backend, isian setoran fisik, dan
 * **selisih keduanya disebut SEBELUM dikirim**. Owner yang baru mengetahui selisihnya
 * setelah trip terkunci tidak bisa lagi memeriksa uangnya.
 *
 * Selisih dihitung `depositVariance` dari `@anekasnack/calc` — paket ber-golden-fixture
 * yang juga dipakai backend menghitung angka yang sama. Menghitungnya ulang di komponen
 * berarti dua tempat yang bisa berbeda.
 */
export function CloseTripDialog({
  trip,
  summary,
  onClose,
  onDone,
}: {
  trip: Trip | null;
  /**
   * Sudah tersedia di halaman DETAIL (ia memang memuatnya). Dari DAFTAR ia `undefined`,
   * dan dialog memuatnya sendiri saat dibuka — daftar hanya membawa `TripResponse` yang
   * memang tak punya ringkasan, dan memuatnya per baris berarti N+1 permintaan demi
   * dialog yang jarang dibuka.
   */
  summary?: TripSummary | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [cash, setCash] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  /**
   * Pesan validasi per-isian dari server. Dulu `closeTripAction` sudah membawanya dan
   * dialog membuangnya, jadi penolakan yang menunjuk satu isian tampil sebagai spanduk
   * merah tanpa petunjuk isian mana.
   */
  const [fieldError, setFieldError] = useState<string | null>(null);
  /** 422 `TRIP_NOT_ACTIVE` — seseorang menutupnya lebih dulu; bukan kegagalan yang layak diulang. */
  const [alreadyClosed, setAlreadyClosed] = useState(false);
  /** Ringkasan yang dimuat sendiri saat dialog dibuka dari daftar. */
  const [loaded, setLoaded] = useState<TripSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const tripId = trip?.id;
  const needsFetch = summary === undefined;

  useEffect(() => {
    if (!tripId || !needsFetch) return;
    let batal = false;
    setLoadingSummary(true);
    loadTripSummaryAction(tripId)
      .then((value) => {
        if (!batal) setLoaded(value);
      })
      .finally(() => {
        if (!batal) setLoadingSummary(false);
      });
    // Dibatalkan saat dialog ditutup sebelum balasan tiba — tanpa ini, membuka lalu
    // menutup dua trip beruntun bisa menampilkan ringkasan trip yang salah.
    return () => {
      batal = true;
    };
  }, [tripId, needsFetch]);

  const close = () => {
    setCash("");
    setNotes("");
    setError(null);
    setFieldError(null);
    setAlreadyClosed(false);
    setLoaded(null);
    onClose();
  };

  const cashDeposited = parseCashDeposited(cash);
  const effective = needsFetch ? loaded : summary;
  const expected = effective?.expectedDeposit ?? null;
  const variance =
    cashDeposited !== null && expected !== null ? depositVariance(expected, cashDeposited) : null;

  const confirm = () => {
    if (!trip || cashDeposited === null) return;
    setError(null);
    setFieldError(null);
    setAlreadyClosed(false);
    startTransition(async () => {
      const result = await closeTripAction(trip.id, cashDeposited, notes, deviceTimeZone());
      if (result.ok) {
        close();
        onDone();
        return;
      }
      setAlreadyClosed(result.code === "TRIP_NOT_ACTIVE");
      setFieldError(result.fieldErrors?.cashDeposited ?? null);
      setError(result.error);
    });
  };

  return (
    <Dialog open={Boolean(trip)} onOpenChange={(next) => !next && close()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tutup trip</DialogTitle>
          <DialogDescription>
            {trip?.routeName ?? "Trip ini"} — {trip?.salesUserName ?? "sales"}. Menutup trip
            menerbitkan dokumen penutupan dan mengunci statusnya. Tindakan ini tidak bisa
            dibatalkan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <dl className="rounded-md border border-border bg-muted/40 px-3 py-2.5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Kas terkumpul</dt>
              <dd className="tabular">
                {effective ? formatCurrency(effective.totalCashCollected) : "—"}
              </dd>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Biaya trip</dt>
              <dd className="tabular">
                {effective ? `− ${formatCurrency(effective.totalExpense)}` : "—"}
              </dd>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-2 font-medium">
              <dt>Seharusnya disetor</dt>
              <dd className="tabular">
                {loadingSummary ? "Memuat…" : expected === null ? "—" : formatCurrency(expected)}
              </dd>
            </div>
          </dl>

          <div className="space-y-1.5">
            <Label htmlFor="cashDeposited">
              Setoran fisik yang diterima
              <span aria-hidden className="text-danger-strong">
                {" "}
                *
              </span>
            </Label>
            {/* Bertopeng titik-ribuan saat mengetik: huruf & simbol tak pernah masuk,
                dan placeholder "1.250.000" akhirnya menjanjikan bentuk yang benar-benar
                dihasilkan isian ini. */}
            <NumericInput
              id="cashDeposited"
              mode="integer"
              prefix="Rp"
              placeholder="1.250.000"
              value={cash}
              onValueChange={setCash}
              disabled={pending}
              aria-invalid={Boolean(fieldError)}
            />
            {fieldError ? (
              <p role="alert" className="text-xs text-danger-strong">
                {fieldError}
              </p>
            ) : (
              <p className="text-xs text-hint">
                Rp 0 adalah nilai yang sah — trip yang seluruh penjualannya transfer memang
                menyetor nol tunai.
              </p>
            )}
          </div>

          {/* Selisih disebut SEBELUM dikirim. Owner yang baru mengetahuinya setelah
              trip terkunci tidak bisa lagi memeriksa uangnya. */}
          {variance !== null ? (
            <p
              aria-live="polite"
              className={cn(
                "rounded-md px-3 py-2.5 text-sm",
                variance === 0
                  ? "bg-success-soft text-success-strong"
                  : "bg-warning-soft text-warning-strong",
              )}
            >
              {variance === 0 ? (
                "Setoran cocok dengan perhitungan."
              ) : (
                <>
                  Selisih <span className="tabular font-semibold">{formatCurrency(variance)}</span>{" "}
                  {variance > 0 ? "lebih" : "kurang"} dari yang seharusnya. Trip tetap bisa
                  ditutup — selisihnya ikut tersimpan di dokumen penutupan.
                </>
              )}
            </p>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="closeNotes">Catatan (opsional)</Label>
            <Textarea
              id="closeNotes"
              placeholder="mis. selisih karena uang bensin belum sempat dicatat."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={pending}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>
                {error}
                {alreadyClosed ? " Muat ulang halaman untuk melihat keadaan terbarunya." : ""}
              </span>
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={close} disabled={pending}>
            Batal
          </Button>
          <Button
            type="button"
            onClick={confirm}
            /* Tombol mati selama setoran belum berupa angka yang sah — dialog tidak
               mengarang nilai, dan tidak mengirim permintaan yang pasti ditolak. */
            disabled={pending || cashDeposited === null || alreadyClosed}
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                Menutup…
              </>
            ) : (
              <>
                <Lock className="size-4" />
                Tutup trip
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
