"use client";

import type { SystemSetting } from "@anekasnack/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { NumericInput } from "@/shared/ui/numeric-input";
import { cn } from "@/shared/lib/cn";

/**
 * Satu isian pengaturan. Bentuknya ditentukan `valueType` dari SERVER, bukan daftar
 * kunci yang ditulis di klien.
 *
 * Sebabnya menentukan: kunci baru bisa lahir kapan saja lewat seed, dan layar yang
 * memetakan kunci→bentuk akan merender pengaturan yang belum dikenalnya sebagai kotak
 * teks polos — termasuk yang bertipe pilihan, yang lalu menerima ketikan bebas dan
 * ditolak server setelah Simpan. Dengan `valueType`, pengaturan yang belum pernah
 * dilihat layar ini tetap dapat isian yang benar.
 *
 * Nilainya SELALU string di kedua arah, apa pun tipenya — itu bentuk yang dikirim dan
 * dibaca backend, jadi tak ada satu pun jalur yang perlu mengonversi tipe.
 */
export function SettingField({
  setting,
  value,
  disabled,
  onChange,
}: {
  setting: SystemSetting;
  value: string;
  disabled: boolean;
  onChange: (key: string, value: string) => void;
}) {
  const id = `setting-${setting.key}`;
  // Baris yang dikunci sistem mati SENDIRI, terpisah dari izin: owner dengan
  // `settings:manage` tetap tak bisa mengubahnya, dan server membalas 422.
  const readOnly = disabled || !setting.editable;
  const set = (next: string) => onChange(setting.key, next);

  return (
    <div className="flex flex-col gap-1.5 py-3">
      <Label htmlFor={id} className="text-sm font-medium">
        {labelFor(setting.key)}
      </Label>

      {renderControl({ setting, id, value, readOnly, set })}

      {setting.description ? (
        <p className="text-xs text-muted-foreground">{setting.description}</p>
      ) : null}
      {!setting.editable ? (
        <p className="text-xs text-hint">Dikunci sistem — tidak bisa diubah dari sini.</p>
      ) : null}
    </div>
  );
}

function renderControl({
  setting,
  id,
  value,
  readOnly,
  set,
}: {
  setting: SystemSetting;
  id: string;
  value: string;
  readOnly: boolean;
  set: (value: string) => void;
}) {
  switch (setting.valueType) {
    case "INTEGER":
      return (
        <NumericInput
          id={id}
          mode="integer"
          value={value}
          disabled={readOnly}
          onValueChange={(masked) => set(masked.replace(/\./g, ""))}
          className={cn("max-w-[16rem]", readOnly && "opacity-60")}
        />
      );

    case "ENUM":
      return (
        <Select value={value} disabled={readOnly} onValueChange={set}>
          <SelectTrigger id={id} className="max-w-[20rem]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {setting.enumOptions.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );

    case "BOOLEAN":
      return (
        <div className="flex items-center gap-2">
          <Switch
            id={id}
            checked={value === "true"}
            disabled={readOnly}
            onCheckedChange={(checked) => set(checked ? "true" : "false")}
          />
          <span className="text-sm text-muted-foreground">
            {value === "true" ? "Aktif" : "Nonaktif"}
          </span>
        </div>
      );

    case "URL":
      return (
        <Input
          id={id}
          type="url"
          value={value}
          disabled={readOnly}
          onChange={(e) => set(e.target.value)}
          // Kosong BUKAN "belum diisi" melainkan "tak ada logo" — dikatakan di sini,
          // bukan dibiarkan ditebak dari isian yang terlihat terbengkalai.
          placeholder="Kosongkan bila tidak ada"
          className={cn(readOnly && "opacity-60")}
        />
      );

    case "JSON":
      return (
        <Textarea
          id={id}
          rows={4}
          value={value}
          disabled={readOnly}
          onChange={(e) => set(e.target.value)}
          className={cn("font-mono text-xs", readOnly && "opacity-60")}
        />
      );

    case "STRING":
    default:
      return (
        <Input
          id={id}
          value={value}
          disabled={readOnly}
          onChange={(e) => set(e.target.value)}
          className={cn(readOnly && "opacity-60")}
        />
      );
  }
}

/**
 * Kunci teknis (`umkm_name`) dijadikan label berbahasa manusia ("Umkm name" tidak cukup:
 * yang dibaca owner harus kalimat, bukan nama kolom). Keterangan panjangnya sudah datang
 * dari `description` milik server, jadi label di sini sengaja pendek.
 *
 * Kunci yang belum terdaftar jatuh ke bentuk terbaca dari kuncinya sendiri — layar tetap
 * bisa memajang pengaturan yang lahir setelah berkas ini ditulis.
 */
const LABELS: Record<string, string> = {
  umkm_name: "Nama UMKM",
  umkm_address: "Alamat",
  umkm_phone: "Telepon",
  umkm_logo_url: "URL logo",
  default_low_stock_threshold: "Ambang stok menipis",
  default_invoice_due_days: "Jatuh tempo tagihan (hari)",
  default_foc_limit_per_activity: "Batas FOC per kunjungan",
  receivable_overdue_days: "Piutang jatuh tempo setelah (hari)",
  notification_polling_interval_sec: "Interval cek notifikasi (detik)",
  cargo_default_expedition: "Ekspedisi bawaan",
  printer_default_paper_size: "Ukuran kertas struk",
  audit_log_retention_months: "Simpan audit log (bulan)",
};

function labelFor(key: string): string {
  const known = LABELS[key];
  if (known) return known;
  const spaced = key.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
