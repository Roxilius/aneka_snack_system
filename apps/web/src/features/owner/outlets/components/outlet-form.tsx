"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, ExternalLink, Loader2 } from "lucide-react";
import type { Outlet } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/shared/ui/combobox";
import type { ComboboxOption } from "@/shared/lib/combobox";
import {
  createOutletAction,
  searchPriceCodesAction,
  searchProvincesAction,
  updateOutletAction,
  type ActionResult,
} from "../actions";
import {
  COORD_LIMITS,
  FIELD_LIMITS,
  emptyOutletForm,
  mapsHref,
  outletToForm,
  parseCoordinate,
} from "../form";
import type { OutletFormValues } from "../types";

/**
 * Isi panel Tambah/Ubah outlet.
 *
 * TIDAK ada isian Status. Backend yang menentukannya saat outlet dibuat (owner →
 * ACTIVE, sales → PENDING_APPROVAL) dan ia hanya berubah lewat aksi Setujui —
 * menampilkannya sebagai isian akan menjanjikan kendali yang tidak ada, lalu
 * mengembalikan nilainya diam-diam setelah simpan.
 *
 * Pesan dari backend dijahit ke field yang tepat lewat `fieldErrors`, bukan satu banner
 * di atas sembilan isian yang memaksa pengguna menebak mana yang salah.
 */
export function OutletForm({
  outlet,
  canReadPriceCodes,
  onSaved,
  onCancel,
}: {
  /** `undefined` = mode tambah. */
  outlet?: Outlet;
  /**
   * `price_code:read` — izin TERSENDIRI, dan gudang tidak memilikinya (V002) meski
   * boleh menyunting outlet. Tanpa izin, isiannya ditampilkan sebagai keterangan
   * baca-saja dan nilainya TETAP dikirim apa adanya; menghilangkannya begitu saja akan
   * membuat gudang menyimpan form biasa lalu diam-diam melepas price code outlet itu —
   * seluruh produknya turun ke harga dasar tanpa siapa pun tahu.
   */
  canReadPriceCodes: boolean;
  onSaved: (saved?: Outlet) => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  /**
   * Label provinsi terpilih disimpan di sini, bukan dicari ulang: combobox mencari di
   * server, jadi setelah pengguna mengganti pilihan, nama barunya hanya diketahui dari
   * option yang ia klik.
   */
  const [province, setProvince] = useState<ComboboxOption | undefined>(
    outlet?.provinceId
      ? { value: outlet.provinceId, label: outlet.provinceName ?? "Provinsi terpilih" }
      : undefined,
  );

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors, isDirty },
  } = useForm<OutletFormValues>({
    defaultValues: outlet ? outletToForm(outlet) : emptyOutletForm(),
  });

  /**
   * Label price code terpilih disimpan di sini, bukan dicari ulang — alasan yang sama
   * dengan provinsi: combobox mencari di server.
   */
  const [priceCode, setPriceCode] = useState<ComboboxOption | undefined>(
    outlet?.priceCodeId
      ? { value: outlet.priceCodeId, label: outlet.priceCodeName ?? "Price code terpilih" }
      : undefined,
  );

  const provinceId = watch("provinceId");
  const priceCodeId = watch("priceCodeId");
  const latitude = watch("latitude");
  const longitude = watch("longitude");
  const editing = Boolean(outlet);

  const maps = mapsHref(
    parseCoordinate(latitude ?? "", COORD_LIMITS.latitude),
    parseCoordinate(longitude ?? "", COORD_LIMITS.longitude),
  );

  const onSubmit = (values: OutletFormValues) => {
    setFormError(null);
    startTransition(async () => {
      const result: ActionResult = outlet
        ? await updateOutletAction(outlet.id, values)
        : await createOutletAction(values);

      if (result.ok) {
        onSaved(result.outlet);
        return;
      }

      // Pesan per-field dulu; sisanya baru jadi banner.
      let attached = false;
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field in values) {
          setError(field as keyof OutletFormValues, { message });
          attached = true;
        }
      }
      // Kode bentrok datang sebagai 409 tanpa peta field — tempelkan ke isiannya.
      if (!attached && result.code === "DUPLICATE_RESOURCE") {
        setError("code", { message: result.error });
        attached = true;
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

        <Field label="Nama outlet" htmlFor="name" error={errors.name?.message} required>
          <Input
            id="name"
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            {...register("name", {
              required: "Nama outlet wajib diisi.",
              maxLength: {
                value: FIELD_LIMITS.name,
                message: `Maksimal ${FIELD_LIMITS.name} karakter.`,
              },
            })}
          />
        </Field>

        <Field
          label="Kode outlet (opsional)"
          htmlFor="code"
          error={errors.code?.message}
          hint="Kosongkan bila belum punya kode — owner bisa memberinya nanti."
        >
          <Input
            id="code"
            autoComplete="off"
            placeholder="mis. OL-001"
            className="tabular uppercase"
            aria-invalid={Boolean(errors.code)}
            {...register("code", {
              maxLength: {
                value: FIELD_LIMITS.code,
                message: `Maksimal ${FIELD_LIMITS.code} karakter.`,
              },
            })}
          />
        </Field>

        <Field label="Alamat" htmlFor="address" error={errors.address?.message} required>
          <Textarea
            id="address"
            placeholder="Nama jalan, nomor, patokan."
            aria-invalid={Boolean(errors.address)}
            {...register("address", { required: "Alamat wajib diisi." })}
          />
        </Field>

        <Field label="Kota" htmlFor="city" error={errors.city?.message} required>
          <Input
            id="city"
            autoComplete="off"
            aria-invalid={Boolean(errors.city)}
            {...register("city", {
              required: "Kota wajib diisi.",
              maxLength: {
                value: FIELD_LIMITS.city,
                message: `Maksimal ${FIELD_LIMITS.city} karakter.`,
              },
            })}
          />
        </Field>

        <Field label="Provinsi" htmlFor="provinceId" error={errors.provinceId?.message} required>
          {/* Field tersembunyi supaya react-hook-form tetap yang memegang nilainya —
              combobox hanya menyetel, tidak menyimpan. */}
          <input type="hidden" {...register("provinceId", { required: "Provinsi wajib dipilih." })} />
          <Combobox
            id="provinceId"
            value={provinceId}
            selected={province}
            fetcher={searchProvincesAction}
            onChange={(option) => {
              setProvince(option ?? undefined);
              setValue("provinceId", option?.value ?? "", {
                shouldValidate: true,
                shouldDirty: true,
              });
            }}
            placeholder="Pilih provinsi"
            searchPlaceholder="Cari provinsi…"
            emptyText="Provinsi tidak ditemukan."
            ariaInvalid={Boolean(errors.provinceId)}
          />
        </Field>

        <Field
          label="Price code (opsional)"
          htmlFor="priceCodeId"
          error={errors.priceCodeId?.message}
          hint="Kosongkan bila outlet ini memakai harga dasar produk — klik lagi pilihan yang sedang aktif untuk mengosongkannya."
        >
          {/* Field tersembunyi supaya react-hook-form tetap yang memegang nilainya —
              combobox hanya menyetel, tidak menyimpan. Ia tetap ada meski pengguna tak
              berhak melihat daftar price code, sehingga nilai lama ikut terkirim utuh. */}
          <input type="hidden" {...register("priceCodeId")} />
          {canReadPriceCodes ? (
            <Combobox
              id="priceCodeId"
              value={priceCodeId}
              selected={priceCode}
              fetcher={searchPriceCodesAction}
              onChange={(option) => {
                setPriceCode(option ?? undefined);
                setValue("priceCodeId", option?.value ?? "", { shouldDirty: true });
              }}
              placeholder="Harga dasar"
              searchPlaceholder="Cari kode / nama…"
              emptyText="Price code tidak ditemukan."
            />
          ) : (
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
              {outlet?.priceCodeName ?? "Harga dasar"}
            </p>
          )}
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Kontak person"
            htmlFor="contactPerson"
            error={errors.contactPerson?.message}
          >
            <Input
              id="contactPerson"
              autoComplete="off"
              placeholder="mis. Bu Aisyah"
              aria-invalid={Boolean(errors.contactPerson)}
              {...register("contactPerson", {
                maxLength: {
                  value: FIELD_LIMITS.contactPerson,
                  message: `Maksimal ${FIELD_LIMITS.contactPerson} karakter.`,
                },
              })}
            />
          </Field>

          <Field label="Telepon" htmlFor="contactPhone" error={errors.contactPhone?.message}>
            <Input
              id="contactPhone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="+628…"
              className="tabular"
              aria-invalid={Boolean(errors.contactPhone)}
              {...register("contactPhone", {
                maxLength: {
                  value: FIELD_LIMITS.contactPhone,
                  message: `Maksimal ${FIELD_LIMITS.contactPhone} karakter.`,
                },
              })}
            />
          </Field>
        </div>

        {/*
          Termin pembayaran (D3) — sumber jatuh tempo SETIAP invoice outlet ini. Ditaruh
          bersebelahan dengan price code karena keduanya menjawab pertanyaan yang sama dari
          dua sisi: berapa harganya, dan kapan dibayarnya.

          Placeholder menyebut baku server, bukan mengisi isiannya: isian yang sudah terisi
          angka membuat owner mengira ia sudah memilihnya sendiri, dan angka baku yang kelak
          berubah akan diam-diam terkunci pada setiap outlet yang pernah dibuka formnya.
        */}
        <Field
          label="Termin pembayaran (hari)"
          htmlFor="paymentTermDays"
          error={errors.paymentTermDays?.message}
          hint="Kosongkan untuk memakai termin yang sudah berlaku. 0 berarti tunai — jatuh tempo di hari invoice terbit."
        >
          <Input
            id="paymentTermDays"
            inputMode="numeric"
            autoComplete="off"
            placeholder="60"
            className="tabular"
            aria-invalid={Boolean(errors.paymentTermDays)}
            {...register("paymentTermDays", {
              validate: (value) => {
                const trimmed = value.trim();
                if (!trimmed) return true;
                const parsed = Number(trimmed);
                if (!Number.isInteger(parsed)) return "Isi angka bulat, tanpa koma.";
                if (parsed < 0) return "Termin tidak bisa negatif.";
                if (parsed > 365) return "Maksimal 365 hari.";
                return true;
              },
            })}
          />
        </Field>

        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitude" htmlFor="latitude" error={errors.latitude?.message}>
              <Input
                id="latitude"
                inputMode="decimal"
                autoComplete="off"
                placeholder="-0.9471"
                className="tabular"
                aria-invalid={Boolean(errors.latitude)}
                {...register("latitude", {
                  validate: (v) =>
                    !v.trim() ||
                    parseCoordinate(v, COORD_LIMITS.latitude) !== undefined ||
                    `Antara -${COORD_LIMITS.latitude} dan ${COORD_LIMITS.latitude}.`,
                })}
              />
            </Field>

            <Field label="Longitude" htmlFor="longitude" error={errors.longitude?.message}>
              <Input
                id="longitude"
                inputMode="decimal"
                autoComplete="off"
                placeholder="100.4172"
                className="tabular"
                aria-invalid={Boolean(errors.longitude)}
                {...register("longitude", {
                  validate: (v) =>
                    !v.trim() ||
                    parseCoordinate(v, COORD_LIMITS.longitude) !== undefined ||
                    `Antara -${COORD_LIMITS.longitude} dan ${COORD_LIMITS.longitude}.`,
                })}
              />
            </Field>
          </div>

          {/* Cukup tautan — layar ini tidak menambah pustaka peta demi satu titik.
              Muncul hanya bila KEDUANYA terisi: satu koordinat tak menunjuk apa pun. */}
          {maps ? (
            <a
              href={maps}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-strong underline underline-offset-4"
            >
              Buka di peta
              <ExternalLink aria-hidden className="size-3" />
            </a>
          ) : (
            <p className="text-xs text-hint">
              Koordinat dipakai sales untuk check-in kunjungan. Boleh dikosongkan.
            </p>
          )}
        </div>

        {!editing ? (
          <p className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
            Status ditentukan otomatis: outlet yang Anda buat langsung aktif, sedangkan
            pendaftaran dari sales menunggu persetujuan.
          </p>
        ) : null}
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
        <Button type="submit" className="flex-1" disabled={pending || !isDirty}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Menyimpan…
            </>
          ) : (
            "Simpan outlet"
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
