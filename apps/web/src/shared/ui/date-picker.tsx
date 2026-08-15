"use client";

import * as React from "react";
import { CalendarIcon, X } from "lucide-react";
import { formatDate } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/shared/lib/cn";

/**
 * Pemilih TANGGAL — satu mekanisme untuk seluruh aplikasi (pola `NumericInput` dan
 * `Combobox`).
 *
 * Ada karena `<input type="date">` bawaan browser tampilannya ditentukan sistem operasi,
 * bukan token tema: bentuk, ikon, dan kalendernya berbeda di Chrome, Firefox, dan
 * Safari, dan tak satu pun mengikuti mode gelap aplikasi. Di layar yang seluruh
 * primitifnya shadcn, satu isian bergaya OS terlihat seperti komponen yang belum jadi.
 *
 * Nilainya STRING `YYYY-MM-DD`, bukan `Date`. Itu bentuk yang dipakai URL
 * (`?dateFrom=`) dan yang diterima backend (`@DateTimeFormat(ISO.DATE)`), jadi
 * memakainya di sini menghapus dua konversi yang masing-masing bisa menggeser hari.
 *
 * **Konversi sengaja LOKAL, bukan lewat `toISOString()`.** `new Date("2026-08-13")`
 * ditafsir UTC, dan `toISOString()` pada tanggal lokal menggeser ke UTC — di WIB
 * keduanya bisa memundurkan tanggal sehari. Kalender yang menyorot tanggal 12 saat
 * pengguna menekan 13 adalah cacat yang hanya muncul di zona tertentu, jadi ia lolos
 * dari pemeriksaan siapa pun yang tidak menjalankannya di sana.
 */

/** `YYYY-MM-DD` → `Date` tengah malam LOKAL (bukan UTC). */
function toLocalDate(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}

/** `Date` → `YYYY-MM-DD` dari komponen LOKALnya. */
function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = "Pilih tanggal",
  min,
  max,
  clearable = true,
  disabled,
  className,
  ariaLabel,
  ariaInvalid,
}: {
  id?: string;
  /** `YYYY-MM-DD`, atau string kosong bila belum dipilih. */
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  /** Batas bawah/atas, `YYYY-MM-DD`. Dipakai menjaga rentang tidak terbalik. */
  min?: string;
  max?: string;
  /** Tombol silang penghapus. Dimatikan untuk isian WAJIB, mis. tanggal opname. */
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  ariaInvalid?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = toLocalDate(value);
  const minDate = min ? toLocalDate(min) : undefined;
  const maxDate = max ? toLocalDate(max) : undefined;

  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={ariaLabel}
            aria-invalid={ariaInvalid}
            className={cn(
              "w-full justify-start px-3 font-normal",
              !selected && "text-muted-foreground",
              // Ruang untuk tombol silang supaya teks tanggal tidak tertimpa.
              clearable && selected && "pr-8",
            )}
          >
            <CalendarIcon className="size-4 shrink-0 opacity-70" />
            {/* Label lewat `@anekasnack/format`, bukan `toLocaleDateString` di sini:
                format tanggal aplikasi ini punya SATU sumber (CLAUDE.md keputusan 8). */}
            <span className="truncate">{selected ? formatDate(value) : placeholder}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={selected}
            defaultMonth={selected}
            onSelect={(date) => {
              onChange(date ? toIsoDate(date) : "");
              setOpen(false);
            }}
            disabled={
              minDate || maxDate
                ? (date) =>
                    Boolean((minDate && date < minDate) || (maxDate && date > maxDate))
                : undefined
            }
            autoFocus
          />
        </PopoverContent>
      </Popover>

      {clearable && selected && !disabled ? (
        <button
          type="button"
          aria-label="Hapus tanggal"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
