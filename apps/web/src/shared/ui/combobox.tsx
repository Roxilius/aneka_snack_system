"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/shared/lib/cn";
import type { ComboboxOption, ComboboxPage } from "@/shared/lib/combobox";

/**
 * Dropdown ber-pencarian yang mencari DI SERVER — satu mekanisme untuk semua daftar
 * pilihan (provinsi, kategori, dan nanti outlet/produk/rute).
 *
 * Kenapa server, padahal provinsi cuma 38 baris: outlet nanti ribuan, dan bila daftar
 * kecil menyaring di browser sementara daftar besar menyaring di server, akan ada dua
 * jenis dropdown yang tampak sama tapi bekerja beda — beda yang baru terasa saat
 * salah satunya melambat. Komponen ini tidak tahu (dan tidak perlu tahu) berapa besar
 * daftarnya; yang tahu hanya `fetcher`.
 *
 * Ada di `shared/ui` dan karena itu DILARANG mengimpor `features/*`. Sumber datanya
 * masuk sebagai prop `fetcher` — biasanya Server Action milik fitur pemanggil.
 */

/**
 * Kontrak datanya (`ComboboxOption`, `ComboboxPage`, `COMBOBOX_PAGE_SIZE`) hidup di
 * `shared/lib/combobox.ts` — modul MURNI, bukan di sini. Server Action pemasok
 * `fetcher` ikut mengimpornya, dan konstanta dari modul `"use client"` tidak sampai
 * utuh ke sisi server. Lihat catatan lengkapnya di berkas itu.
 */

/** Sama dengan toolbar Produk (`products-toolbar.tsx`) — bukan angka baru yang mirip. */
const SEARCH_DEBOUNCE_MS = 300;

export function Combobox({
  value,
  selected,
  fetcher,
  onChange,
  id,
  placeholder = "Pilih…",
  searchPlaceholder = "Ketik untuk mencari…",
  emptyText = "Tidak ada yang cocok.",
  ariaLabel,
  ariaInvalid,
  disabled,
  className,
}: {
  /** `""` = belum dipilih. */
  value: string;
  /**
   * Label untuk `value` yang sedang terpilih. Pemanggil yang memasoknya karena hanya
   * ia yang tahu asalnya: panel Ubah sudah punya (`outlet.provinceName`), sedangkan
   * filter toolbar harus mengambilnya lewat `GET /{resource}/{id}` — URL hanya
   * menyimpan id, dan menampilkan UUID mentah bukan pilihan.
   */
  selected?: ComboboxOption;
  fetcher: (search: string) => Promise<ComboboxPage>;
  onChange: (option: ComboboxOption | null) => void;
  id?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  ariaLabel?: string;
  ariaInvalid?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState<ComboboxPage>({ options: [], total: 0 });
  const [pending, startTransition] = useTransition();

  /**
   * Hasil yang datang terlambat tidak boleh menimpa hasil ketikan yang lebih baru —
   * jaringan tidak menjamin urutan balasan, dan tanpa penanda ini daftar bisa
   * "kembali" ke kata kunci sebelumnya beberapa ratus milidetik setelah diketik.
   */
  const requestId = useRef(0);

  const load = useCallback(
    (term: string) => {
      const current = ++requestId.current;
      startTransition(async () => {
        const result = await fetcher(term);
        if (current === requestId.current) setPage(result);
      });
    },
    [fetcher],
  );

  useEffect(() => {
    if (!open) return;
    // Dibuka → langsung tampilkan halaman pertama tanpa menunggu pengguna mengetik.
    if (!search) {
      load("");
      return;
    }
    const timer = setTimeout(() => load(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [open, search, load]);

  const choose = (option: ComboboxOption) => {
    // Memilih ulang nilai yang sama = membatalkan pilihan, kebiasaan combobox shadcn.
    onChange(option.value === value ? null : option);
    setOpen(false);
    setSearch("");
  };

  const label = selected?.value === value ? selected.label : undefined;
  const sisa = page.total - page.options.length;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          aria-invalid={ariaInvalid}
          disabled={disabled}
          className={cn("w-full justify-between font-normal", className)}
        >
          <span className={cn("truncate", !label && "text-muted-foreground")}>
            {label ?? placeholder}
          </span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>

      {/* Lebar mengikuti pemicunya supaya di 390px popover tidak melebihi layar. */}
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
        {/* `shouldFilter={false}` — penyaringan milik server; membiarkan cmdk ikut
            menyaring akan MENYEMBUNYIKAN hasil yang sudah benar hanya karena
            pencocokan fuzzy-nya menilai lain. */}
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={searchPlaceholder}
          />
          <CommandList>
            {pending ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground"
              >
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                Memuat…
              </div>
            ) : (
              <CommandEmpty>{emptyText}</CommandEmpty>
            )}

            {page.options.map((option) => (
              <CommandItem key={option.value} value={option.value} onSelect={() => choose(option)}>
                <Check
                  aria-hidden
                  className={cn("size-4", option.value === value ? "opacity-100" : "opacity-0")}
                />
                <span className="truncate">{option.label}</span>
                {option.hint ? (
                  <span className="tabular ml-auto text-xs text-muted-foreground">
                    {option.hint}
                  </span>
                ) : null}
              </CommandItem>
            ))}

            {/* Tanpa baris ini daftar yang terpotong terbaca sebagai daftar lengkap,
                dan pengguna menyimpulkan pilihannya memang tidak ada. */}
            {sisa > 0 ? (
              <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
                Menampilkan <span className="tabular">{page.options.length}</span> dari{" "}
                <span className="tabular">{page.total}</span> — persempit pencarian.
              </p>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
