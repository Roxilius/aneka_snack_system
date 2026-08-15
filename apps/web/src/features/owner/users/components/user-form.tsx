"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import type { User } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Combobox } from "@/shared/ui/combobox";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { createUserAction, searchRolesAction, updateUserAction, type ActionResult } from "../actions";
import {
  FIELD_LIMITS,
  PASSWORD_MIN,
  emailChanged,
  emptyUserForm,
  roleLabel,
  userToForm,
} from "../form";
import type { UserFormValues } from "../types";

/**
 * Isi panel Tambah/Ubah pengguna.
 *
 * Bentuknya BERBEDA antara dua mode, dan perbedaannya bukan kosmetik (§4.1):
 * - `password` HANYA di mode Tambah. Endpoint `PUT /users/{id}` tidak menerimanya sama
 *   sekali; isian yang menerima ketikan lalu tidak mengirim apa pun berbohong kepada
 *   pemakainya. Menggantinya punya jalur & dialognya sendiri karena konsekuensinya
 *   berbeda: sesi user itu diputus.
 * - `isActive` HANYA di mode Ubah. User baru lahir aktif — akun yang lahir nonaktif
 *   tidak akan pernah bisa dipakai staf yang baru dibuatkan.
 */
export function UserForm({
  user,
  currentUserId,
  onSaved,
  onCancel,
}: {
  /** `undefined` = mode tambah. */
  user?: User;
  currentUserId: string;
  onSaved: (saved?: User) => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const editing = Boolean(user);
  const isSelf = user?.id === currentUserId;
  const originalEmail = user?.email ?? "";

  /**
   * Label peran terpilih disimpan di sini, bukan dicari ulang: combobox mencari di
   * server, jadi setelah pengguna mengganti pilihan, nama barunya hanya diketahui dari
   * option yang ia klik.
   */
  const [role, setRole] = useState<ComboboxOption | undefined>(
    user?.role.id
      ? {
          value: user.role.id,
          label: roleLabel(String(user.role.name)),
          hint: String(user.role.name),
        }
      : undefined,
  );

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors, isDirty },
  } = useForm<UserFormValues>({
    defaultValues: user ? userToForm(user) : emptyUserForm(),
  });

  const roleId = watch("roleId");
  const isActive = watch("isActive");
  const email = watch("email");

  const onSubmit = (values: UserFormValues) => {
    setFormError(null);
    startTransition(async () => {
      const result: ActionResult = user
        ? await updateUserAction(user.id, values)
        : await createUserAction(values);

      if (result.ok) {
        onSaved(result.user);
        return;
      }

      // Pesan per-field dulu; sisanya baru jadi banner.
      let attached = false;
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field in values) {
          setError(field as keyof UserFormValues, { message });
          attached = true;
        }
      }
      /**
       * Email bentrok datang sebagai 409 TANPA peta field, jadi ditempelkan ke isiannya.
       *
       * Kalimatnya ditulis DI SINI, bukan diambil dari server, karena dua-duanya kurang:
       * `messageForCode` mengembalikan kalimat KATALOG untuk code yang dikenal ("Data
       * dengan nilai unik yang sama sudah ada"), sedangkan pesan backend sendiri berbunyi
       * "User dengan email 'x' sudah ada" — persis kalimat yang membuat owner mengira
       * salah lihat, sebab akun pemilik email itu memang TIDAK ADA di daftar (sudah
       * dihapus, tapi emailnya terpakai selamanya).
       *
       * UTANG (TECH_DEBT T-10): penjelasan ini SEHARUSNYA datang dari backend — hanya ia
       * yang tahu email itu milik akun aktif atau akun terhapus, dan di sini keduanya
       * disamaratakan. Perbaikannya menambah KODE error baru, bukan memperhalus kalimat
       * backend, karena kalimat itu memang diabaikan `messageForCode`.
       */
      if (!attached && result.code === "DUPLICATE_RESOURCE") {
        setError("email", {
          message:
            "Email ini sudah dipakai akun lain — termasuk akun yang sudah dihapus, karena alamatnya tidak bisa dipakai ulang. Pakai alamat lain.",
        });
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

        <Field label="Nama lengkap" htmlFor="fullName" error={errors.fullName?.message} required>
          <Input
            id="fullName"
            autoComplete="off"
            aria-invalid={Boolean(errors.fullName)}
            {...register("fullName", {
              required: "Nama lengkap wajib diisi.",
              maxLength: {
                value: FIELD_LIMITS.fullName,
                message: `Maksimal ${FIELD_LIMITS.fullName} karakter.`,
              },
            })}
          />
        </Field>

        <Field
          label="Email"
          htmlFor="email"
          error={errors.email?.message}
          required
          hint={
            /**
             * Kalimat mode UBAH sempat berbunyi "alamat lamanya tidak bisa dipakai akun
             * lain" — dan itu KELIRU. Diverifikasi langsung ke backend 13 Agu 2026:
             * mengubah email menimpa barisnya di tempat, sehingga alamat lama BEBAS dan
             * akun baru dengan alamat itu berhasil dibuat (201). Yang benar-benar
             * terkunci adalah alamat milik akun yang DIHAPUS — soft delete menyisakan
             * barisnya, dan `users.email` UNIQUE global menembusnya (409).
             *
             * Dua hal yang berbeda itu tertukar, dan akibatnya bukan sekadar kalimat
             * yang salah: owner yang percaya alamat lama terkunci akan menghindari
             * memakainya kembali untuk staf pengganti, padahal itu justru boleh.
             */
            editing
              ? isSelf
                ? "Dipakai untuk login. Setelah diubah, Anda harus masuk dengan alamat BARU. Alamat lama menjadi bebas dan boleh dipakai akun lain."
                : "Dipakai untuk login. Setelah diubah, ia harus masuk dengan alamat BARU. Alamat lamanya menjadi bebas dan boleh dipakai akun lain."
              : "Dipakai untuk login. Alamat yang pernah dipakai akun TERHAPUS tetap tidak bisa dipakai lagi."
          }
        >
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            placeholder="nama@anekasnack.com"
            aria-invalid={Boolean(errors.email)}
            {...register("email", {
              required: "Email wajib diisi.",
              maxLength: {
                value: FIELD_LIMITS.email,
                message: `Maksimal ${FIELD_LIMITS.email} karakter.`,
              },
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: "Format email tidak valid.",
              },
            })}
          />
        </Field>

        {/* Peringatan hanya muncul saat alamatnya BENAR-BENAR berubah — memperingatkan
            akibat yang tidak terjadi membuat peringatan berikutnya ikut diabaikan. */}
        {editing && emailChanged(originalEmail, email ?? "") ? (
          <p className="rounded-md bg-warning-soft px-3 py-2.5 text-xs text-warning-strong">
            {isSelf
              ? "Setelah disimpan, Anda login memakai alamat baru ini. Sesi Anda tidak terputus."
              : "Setelah disimpan, ia login memakai alamat baru ini. Sesinya yang sedang berjalan tidak terputus."}
          </p>
        ) : null}

        {!editing ? (
          <Field
            label="Password awal"
            htmlFor="password"
            error={errors.password?.message}
            required
            hint={`Minimal ${PASSWORD_MIN} karakter. Beritahukan langsung ke stafnya — Anda bisa meresetnya kapan saja bila ia lupa.`}
          >
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className="pr-10"
                aria-invalid={Boolean(errors.password)}
                {...register("password", {
                  required: "Password wajib diisi.",
                  minLength: {
                    value: PASSWORD_MIN,
                    message: `Minimal ${PASSWORD_MIN} karakter.`,
                  },
                })}
              />
              <PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />
            </div>
          </Field>
        ) : null}

        <Field label="Telepon" htmlFor="phone" error={errors.phone?.message}>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="+628…"
            className="tabular"
            aria-invalid={Boolean(errors.phone)}
            {...register("phone", {
              maxLength: {
                value: FIELD_LIMITS.phone,
                message: `Maksimal ${FIELD_LIMITS.phone} karakter.`,
              },
            })}
          />
        </Field>

        <Field
          label="Peran"
          htmlFor="roleId"
          error={errors.roleId?.message}
          required
          hint="Peran menentukan menu yang ia lihat setelah login. Perubahannya berlaku setelah ia login ulang."
        >
          {/* Field tersembunyi supaya react-hook-form tetap yang memegang nilainya —
              combobox hanya menyetel, tidak menyimpan. */}
          <input type="hidden" {...register("roleId", { required: "Peran wajib dipilih." })} />
          <Combobox
            id="roleId"
            value={roleId}
            selected={role}
            fetcher={searchRolesAction}
            onChange={(option) => {
              setRole(option ?? undefined);
              setValue("roleId", option?.value ?? "", {
                shouldValidate: true,
                shouldDirty: true,
              });
            }}
            placeholder="Pilih peran"
            searchPlaceholder="Cari peran…"
            emptyText="Peran tidak ditemukan."
            ariaInvalid={Boolean(errors.roleId)}
          />
        </Field>

        {editing ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5">
              <Label htmlFor="isActive" className="cursor-pointer">
                Akun aktif
              </Label>
              <Switch
                id="isActive"
                checked={isActive}
                // Backend menolak 400 bila pengguna menonaktifkan akunnya sendiri —
                // sakelarnya dimatikan, bukan ditawarkan lalu gagal.
                disabled={isSelf}
                onCheckedChange={(next) => setValue("isActive", next, { shouldDirty: true })}
              />
            </div>
            <p className="text-xs text-hint">
              {isSelf
                ? "Anda tidak bisa menonaktifkan akun sendiri."
                : "Akun nonaktif tidak bisa login, tapi seluruh riwayatnya tetap utuh."}
            </p>
          </div>
        ) : (
          <p className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
            Akun langsung aktif dan bisa dipakai login begitu disimpan.
          </p>
        )}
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
            "Simpan pengguna"
          )}
        </Button>
      </div>
    </form>
  );
}

/**
 * Tombol lihat/sembunyi password. Ada karena password awal diketik SEKALI lalu dibacakan
 * ke stafnya — salah ketik yang tak terlihat berarti akun yang baru dibuat langsung
 * tidak bisa dipakai, dan owner tak punya cara memastikannya selain mereset ulang.
 */
function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? "Sembunyikan password" : "Tampilkan password"}
      className="absolute right-1 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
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
