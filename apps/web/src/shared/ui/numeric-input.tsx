"use client";

import * as React from "react";
import { groupDecimal, groupDigits } from "@anekasnack/format";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/shared/lib/cn";

/**
 * Isian ANGKA bertopeng — satu mekanisme untuk seluruh aplikasi.
 *
 * Ada karena `inputMode="numeric"` TIDAK menahan apa pun: ia hanya petunjuk papan-ketik
 * ponsel, sedangkan di desktop "abc" tetap masuk. Sebelum komponen ini, tujuh dari
 * sepuluh isian numerik web menerima huruf dan simbol, dan satu-satunya umpan balik
 * datang setelah Simpan ditekan — pada `close-trip-dialog` bahkan tanpa pesan sama
 * sekali, hanya tombol yang diam-diam mati.
 *
 * Topengnya sendiri sudah ada dan terbukti (`groupDigits` di `product-form`,
 * `price-editor`); yang belum pernah ada adalah satu tempat untuk memasangnya. Tiga hal
 * yang karena itu kini benar di semua isian sekaligus:
 *
 * 1. **Huruf & simbol tak pernah masuk** — dibuang saat mengetik, bukan saat mengirim.
 * 2. **Kursor tidak melompat.** Kedua topeng lama menulis ulang seluruh nilai tiap
 *    ketukan, sehingga menyisipkan digit di tengah "1.250.000" melempar kursor ke ujung.
 *    Dipulihkan di sini dari CACAH DIGIT sebelum kursor — bukan dari indeks karakter,
 *    yang bergeser tiap kali pemisah ribuan lahir atau mati.
 * 3. **Adornment (Rp / kg) satu bentuk**, bukan disalin per layar.
 *
 * Dua gaya pemakaian sengaja didukung, sebab keduanya sudah hidup di repo ini:
 * `register()` react-hook-form (products, pricing) dan `value`/`onChange` terkendali
 * (tutup trip, packing list, cargo). Keduanya menerima STRING bertopeng — konversi ke
 * angka tetap milik `form.ts`/`selectors.ts` masing-masing fitur, yang murni dan ber-test.
 */
/**
 * `integer` dipakai uang MAUPUN jumlah pcs — topengnya memang sama persis (titik ribuan,
 * tanpa pecahan), dan yang membedakan uang hanyalah `prefix="Rp"`. Menamainya
 * `"currency"` akan membuat isian "Jumlah (pcs)" terbaca sebagai uang di setiap
 * pemanggilan.
 */
export type NumericMode = "integer" | "decimal";

export interface NumericInputProps extends Omit<InputProps, "type" | "value"> {
  mode: NumericMode;
  value?: string;
  /**
   * Gaya TERKENDALI: menerima nilai yang SUDAH bertopeng, jadi pemanggil tak memformat
   * lagi. Gaya react-hook-form tidak memakainya — `{...register("basePrice")}` cukup,
   * sebab `onChange` bawaannya diteruskan setelah nilai DOM ditimpa versi bertopeng.
   */
  onValueChange?: (masked: string) => void;
  /**
   * Satuan yang dipajang di dalam bingkai isian: "Rp" di kiri untuk uang, "kg" di kanan
   * untuk berat. Sengaja BUKAN bagian dari nilai — ia tak boleh ikut terkirim, dan
   * pengguna tak boleh bisa menghapusnya.
   */
  prefix?: string;
  suffix?: string;
  /**
   * Kelas untuk BINGKAI (pembungkus adornment), bukan untuk `<input>`-nya. Dipisah karena
   * lebar & keadaan visual isian ber-adornment melekat pada bingkainya — `className` yang
   * dipasang ke input di dalam bingkai tidak bisa mengaturnya. Tanpa prefix/suffix, prop
   * ini tak berpengaruh sebab bingkainya memang tidak dirender.
   */
  wrapperClassName?: string;
}

const maskFor = (mode: NumericMode) => (mode === "integer" ? groupDigits : groupDecimal);

/** Cacah karakter yang BERARTI (digit & pemisah desimal) hingga posisi tertentu. */
const significantBefore = (text: string, caret: number): number =>
  (text.slice(0, caret).match(/[\d.,]/g) ?? []).filter((ch) => /\d/.test(ch)).length;

/**
 * Posisi kursor setelah topeng dipasang: maju sampai jumlah digit yang dilewati sama
 * dengan sebelumnya. Pemisah ribuan yang baru lahir karena itu tidak menggeser apa pun.
 */
function caretAfterMask(masked: string, digitsBefore: number): number {
  if (digitsBefore <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < masked.length; i += 1) {
    if (/\d/.test(masked[i] as string)) {
      seen += 1;
      if (seen === digitsBefore) return i + 1;
    }
  }
  return masked.length;
}

export const NumericInput = React.forwardRef<HTMLInputElement, NumericInputProps>(
  (
    {
      mode,
      value,
      onValueChange,
      onChange,
      prefix,
      suffix,
      className,
      wrapperClassName,
      ...props
    },
    ref,
  ) => {
    const inner = React.useRef<HTMLInputElement | null>(null);
    /** Posisi kursor yang harus dipulihkan setelah React me-render nilai bertopeng. */
    const pendingCaret = React.useRef<number | null>(null);

    React.useLayoutEffect(() => {
      const el = inner.current;
      if (el && pendingCaret.current !== null) {
        el.setSelectionRange(pendingCaret.current, pendingCaret.current);
        pendingCaret.current = null;
      }
    });

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const el = event.target;
      const caret = el.selectionStart ?? el.value.length;
      const digits = significantBefore(el.value, caret);
      const masked = maskFor(mode)(el.value);

      // Nilai DOM ditimpa SEBELUM handler mana pun dipanggil. Itulah yang membuat kedua
      // gaya pemakaian bekerja dari satu jalur: react-hook-form membaca `event.target
      // .value` di `onChange` bawaan `register()`, sehingga yang tersimpan sudah versi
      // bertopeng tanpa `setValue` manual di tiap form.
      el.value = masked;
      pendingCaret.current = caretAfterMask(masked, digits);
      onValueChange?.(masked);
      onChange?.(event);
    };

    const field = (
      <Input
        {...props}
        ref={(node) => {
          inner.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        type="text"
        inputMode={mode === "integer" ? "numeric" : "decimal"}
        autoComplete="off"
        {...(value !== undefined ? { value } : {})}
        onChange={handleChange}
        className={cn("tabular", prefix || suffix ? "border-0 px-0 focus-visible:ring-0" : "", className)}
      />
    );

    if (!prefix && !suffix) return field;

    return (
      // Bingkai dipindahkan ke pembungkus supaya "Rp" berada DI DALAM kotak yang menyala
      // saat fokus — adornment di luar bingkai terbaca sebagai label, bukan satuan.
      <div
        className={cn(
          "flex items-center gap-2 rounded-md border border-border px-3 focus-within:ring-2 focus-within:ring-ring",
          wrapperClassName,
        )}
      >
        {prefix ? <span className="text-sm text-muted-foreground">{prefix}</span> : null}
        {field}
        {suffix ? <span className="text-sm text-muted-foreground">{suffix}</span> : null}
      </div>
    );
  },
);

NumericInput.displayName = "NumericInput";
