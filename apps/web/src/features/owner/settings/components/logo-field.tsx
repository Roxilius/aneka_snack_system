"use client";

import { useRef, useState } from "react";
import { AlertCircle, ImageOff, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { presignLogoAction } from "../actions";

/** FR-SET-10: PNG/JPG, maks 1 MB, disarankan 200×200. */
const MAX_BYTES = 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg"];

/**
 * Isian logo UMKM — satu-satunya isian di layar ini yang tidak diketik.
 *
 * <p>Ia berdiri terpisah dari `SettingField` karena bukan lagi soal `valueType`: nilainya
 * memang URL, tapi URL yang **hanya boleh lahir dari unggahan kita sendiri**. Server
 * menolak alamat lain (`umkm_logo_url harus berkas yang diunggah lewat tombol Unggah`),
 * jadi kotak teks bebas di sini hanya akan menawarkan satu-satunya cara yang pasti gagal.
 *
 * Tiga hal yang menentukan bentuknya:
 *
 * 1. **Berkasnya tidak lewat server kita.** Presign → `PUT` langsung ke penyimpanan, pola
 *    yang sama dengan foto bukti lapangan (§17.1). Yang kembali ke draf hanya `publicUrl`.
 * 2. **Unggah TIDAK langsung menyimpan pengaturan.** Ia hanya mengisi draf, dan tombol
 *    Simpan di bawah yang menuliskannya. Menyimpan diam-diam saat berkas dipilih akan
 *    membuat satu isian berperilaku berbeda dari sebelas isian di sekitarnya — dan
 *    "Batalkan" lalu tidak mengembalikan logo yang lama.
 * 3. **Berkas yang ditolak dikatakan SEBELUM diunggah** (tipe & ukuran). Menyerahkannya ke
 *    penyimpanan berarti owner menunggu unggahan selesai untuk mendapat kegagalan yang
 *    sudah bisa diketahui saat berkas dipilih.
 */
export function LogoField({
  value,
  disabled,
  description,
  onChange,
}: {
  value: string;
  disabled: boolean;
  description: string | null;
  onChange: (key: string, value: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file: File) => {
    setError(null);

    if (!ACCEPTED.includes(file.type)) {
      setError("Logo harus berkas PNG atau JPG.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(
        `Ukuran logo ${(file.size / 1024 / 1024).toFixed(1)} MB, melebihi batas 1 MB.`,
      );
      return;
    }

    setBusy(true);
    try {
      const grant = await presignLogoAction(file.type);
      if (!grant.ok) {
        setError(grant.error);
        return;
      }
      // `fetch` polos, bukan lewat BFF: tujuannya bukan API kita, balasannya bukan
      // `ApiResponse`, dan menyertakan cookie sesi ke sana berarti mengirimkannya kepada
      // pihak yang tidak membutuhkannya.
      const res = await fetch(grant.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!res.ok) {
        setError(`Unggah gagal (${res.status}). Coba lagi.`);
        return;
      }
      onChange("umkm_logo_url", grant.publicUrl);
    } catch {
      // Penyimpanan tak terjangkau dari browser adalah kegagalan yang PALING mungkin di
      // sini dan paling tak terbaca: `fetch` lintas-origin yang gagal melempar TypeError
      // tanpa status. Disebut sebagai kemungkinan, bukan ditutup dengan "terjadi kesalahan".
      setError("Penyimpanan tidak dapat dihubungi dari browser ini.");
    } finally {
      setBusy(false);
      // Direset supaya memilih berkas yang SAMA setelah gagal tetap memicu `change`.
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-1.5 py-3">
      <Label className="text-sm font-medium">Logo UMKM</Label>

      <div className="flex items-center gap-3">
        <LogoPreview url={value} />

        <div className="flex flex-col gap-1.5">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? (
                <>
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                  Mengunggah…
                </>
              ) : (
                <>
                  <Upload className="size-4" />
                  {value ? "Ganti logo" : "Unggah logo"}
                </>
              )}
            </Button>

            {value ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || busy}
                onClick={() => onChange("umkm_logo_url", "")}
              >
                Hapus
              </Button>
            ) : null}
          </div>

          <p className="text-xs text-hint">PNG atau JPG, maksimal 1 MB. Disarankan 200×200.</p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void pick(file);
        }}
      />

      {error ? (
        <p role="alert" className="flex items-start gap-1.5 text-xs text-danger-strong">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}

      {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
    </div>
  );
}

/**
 * Kosong BUKAN "belum diisi" melainkan "tak ada logo" — keadaan yang sah dan memang bentuk
 * seed-nya, jadi ia dikatakan alih-alih dibiarkan terbaca sebagai kotak yang gagal memuat.
 */
function LogoPreview({ url }: { url: string }) {
  if (!url) {
    return (
      <div className="flex size-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-muted-foreground">
        <ImageOff aria-hidden className="size-5" />
        <span className="text-[10px] leading-none">kosong</span>
      </div>
    );
  }
  return (
    // Sumbernya penyimpanan objek yang host-nya ditentukan env (`S3_PUBLIC_URL`), jadi ia
    // tak bisa didaftarkan di `images.remotePatterns` saat build. Logo juga sudah dibatasi
    // 1 MB, sehingga pengoptimalan `next/image` tidak menambah apa pun di sini.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt="Logo UMKM"
      className="size-16 shrink-0 rounded-lg border border-border object-contain"
    />
  );
}
