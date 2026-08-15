"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, Loader2 } from "lucide-react";
import type { StockLocation } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Combobox } from "@/shared/ui/combobox";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { createTripAction, searchRoutesAction, searchSalesUsersAction } from "../actions";
import { deviceTimeZone, emptyTripForm, validateTripForm } from "../form";
import type { TripFormValues } from "../types";

/**
 * Nilai sentinel "biarkan backend yang memilih van".
 *
 * `Select` shadcn tidak menerima `value=""` untuk item, sedangkan yang perlu dikirim ke
 * backend justru field yang ABSEN. Sentinel ini hidup di layar saja dan diterjemahkan
 * balik jadi string kosong sebelum masuk ke form state.
 */
const AUTO_VAN = "__auto__";

/**
 * Isi panel "Buat trip".
 *
 * TIDAK ada isian Status — backend selalu melahirkan trip sebagai `PLANNED`, dan ia
 * berpindah sebagai AKIBAT muat van lalu penutupan. Menampilkannya sebagai isian akan
 * menjanjikan kendali yang tidak ada, lalu mengembalikan nilainya diam-diam.
 *
 * `createdTz` dibaca dari PERANGKAT saat kirim, bukan diketik dan bukan dibaca di
 * server: server berjalan UTC (`UtcTimeZoneVerifier` menolak boot bila bukan), jadi
 * membacanya di sana membuat dokumen turunan tampil 7 jam meleset dari induknya.
 */
export function TripForm({
  vanLocations,
  onSaved,
  onCancel,
}: {
  vanLocations: StockLocation[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  /**
   * Label rute & sales terpilih disimpan di sini, bukan dicari ulang: combobox mencari
   * DI SERVER, jadi setelah pengguna memilih, namanya hanya diketahui dari option yang
   * ia klik.
   */
  const [route, setRoute] = useState<ComboboxOption | undefined>();
  const [sales, setSales] = useState<ComboboxOption | undefined>();

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors },
  } = useForm<TripFormValues>({ defaultValues: emptyTripForm() });

  const routeId = watch("routeId");
  const salesUserId = watch("salesUserId");
  const vanLocationId = watch("vanLocationId");

  /**
   * Van yang boleh dipakai sales terpilih: miliknya sendiri + van tak bertuan.
   *
   * Van tak bertuan sengaja ikut — baris lama dan armada cadangan memang `ownerUserId`
   * null, dan backend pun membiarkannya dipakai siapa saja. Yang disaring hanya van yang
   * jelas milik sales LAIN, sebab backend menolaknya.
   */
  const selectableVans = vanLocations.filter(
    (location) => !location.ownerUserId || location.ownerUserId === salesUserId,
  );

  const onSubmit = (values: TripFormValues) => {
    setFormError(null);

    // Diperiksa di klien JUGA supaya rentang tanggal terbalik tidak perlu perjalanan
    // ke server hanya untuk membalas hal yang sudah bisa diketahui di sini.
    const lokal = validateTripForm(values);
    if (Object.keys(lokal).length > 0) {
      for (const [field, message] of Object.entries(lokal)) {
        setError(field as keyof TripFormValues, { message });
      }
      return;
    }

    startTransition(async () => {
      const result = await createTripAction(values, deviceTimeZone());
      if (result.ok) {
        onSaved();
        return;
      }

      // Pesan per-field dulu; sisanya baru jadi banner di atas form.
      let attached = false;
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field in values) {
          setError(field as keyof TripFormValues, { message });
          attached = true;
        }
      }
      if (!attached) setFormError(result.error);
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-4 sm:px-5">
        {formError ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {formError}
          </p>
        ) : null}

        <Field
          label="Rute"
          htmlFor="routeId"
          error={errors.routeId?.message}
          required
          hint="Rute tanpa outlet akan ditolak — jumlah outletnya tertera di daftar."
        >
          <Combobox
            value={routeId}
            selected={route}
            fetcher={searchRoutesAction}
            onChange={(option) => {
              setRoute(option ?? undefined);
              setValue("routeId", option?.value ?? "", { shouldValidate: false });
            }}
            placeholder="Pilih rute"
            searchPlaceholder="Cari nama rute…"
            emptyText="Rute tidak ditemukan."
            ariaLabel="Rute trip"
          />
        </Field>

        <Field
          label="Sales"
          htmlFor="salesUserId"
          error={errors.salesUserId?.message}
          required
          hint="Satu sales hanya boleh punya satu trip yang sedang berjalan."
        >
          <Combobox
            value={salesUserId}
            selected={sales}
            fetcher={searchSalesUsersAction}
            onChange={(option) => {
              setSales(option ?? undefined);
              setValue("salesUserId", option?.value ?? "", { shouldValidate: false });
            }}
            placeholder="Pilih sales"
            searchPlaceholder="Cari nama sales…"
            emptyText="Sales tidak ditemukan."
            ariaLabel="Sales trip"
          />
        </Field>

        <Field
          label="Lokasi van"
          htmlFor="vanLocationId"
          error={errors.vanLocationId?.message}
          hint="Van inilah yang dimuat gudang, dan yang harus kosong sebelum trip ditutup."
        >
          {/*
            `Select`, bukan combobox cari-di-server: van hanya segelintir dan seluruhnya
            muat dalam satu dropdown. Aturan "cari di server" berlaku untuk daftar yang
            bisa tumbuh (outlet, produk, provinsi) — armada bukan salah satunya.

            TIDAK wajib sejak 13 Agu 2026: bakunya "otomatis", dan backend memakai van
            milik sales itu — dibuatkan bila ia belum punya. Sebelumnya wajib, dan itu
            jalan buntu bagi sales baru sebab tak ada satu pun endpoint yang bisa membuat
            lokasi bertipe VAN.
          */}
          <Select
            value={vanLocationId || AUTO_VAN}
            onValueChange={(value) =>
              setValue("vanLocationId", value === AUTO_VAN ? "" : value, {
                shouldValidate: false,
                shouldDirty: true,
              })
            }
          >
            <SelectTrigger id="vanLocationId" aria-invalid={Boolean(errors.vanLocationId)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={AUTO_VAN}>Van milik sales ini (otomatis)</SelectItem>
              {/*
                Hanya van yang BOLEH dipakai sales terpilih yang ditawarkan: miliknya
                sendiri, plus van tak bertuan (armada cadangan / data lama). Van milik
                sales lain ditolak backend — menawarkannya berarti menawarkan pilihan yang
                pasti gagal, dan pola "aksi yang pasti ditolak server tidak ditawarkan"
                sudah dipakai `owner/outlets` dan `owner/trips`.
              */}
              {selectableVans.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  {location.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {salesUserId && selectableVans.length === 0 ? (
          <p className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
            Sales ini belum punya van. Biarkan pilihan &ldquo;otomatis&rdquo; — vannya
            dibuatkan saat trip disimpan.
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Rencana mulai"
            htmlFor="plannedStartDate"
            error={errors.plannedStartDate?.message}
            required
          >
            <Input
              id="plannedStartDate"
              type="date"
              className="tabular"
              aria-invalid={Boolean(errors.plannedStartDate)}
              {...register("plannedStartDate")}
            />
          </Field>

          <Field
            label="Rencana selesai"
            htmlFor="plannedEndDate"
            error={errors.plannedEndDate?.message}
            hint="Boleh dikosongkan."
          >
            <Input
              id="plannedEndDate"
              type="date"
              className="tabular"
              aria-invalid={Boolean(errors.plannedEndDate)}
              {...register("plannedEndDate")}
            />
          </Field>
        </div>

        <Field label="Catatan (opsional)" htmlFor="notes" error={errors.notes?.message}>
          <Textarea
            id="notes"
            placeholder="mis. bawa contoh produk baru."
            {...register("notes")}
          />
        </Field>

        <p className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
          Trip lahir berstatus Direncanakan. Statusnya berubah menjadi Berjalan sendiri
          begitu gudang mencatat muat van.
        </p>
      </div>

      <div className="flex gap-2 border-t border-border bg-card px-4 py-3 sm:px-5">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={pending}
        >
          Batal
        </Button>
        <Button type="submit" className="flex-1" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Menyimpan…
            </>
          ) : (
            "Buat trip"
          )}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  required = false,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {required ? (
          <span aria-hidden className="text-danger-strong">
            {" "}
            *
          </span>
        ) : null}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-danger-strong">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-hint">{hint}</p>
      ) : null}
    </div>
  );
}
