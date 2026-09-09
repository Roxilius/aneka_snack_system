"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type { SystemSetting } from "@anekasnack/types";
import { saveSettingsAction } from "../actions";
import { countChanges, groupByCategory, initialDraft, toItemsPayload } from "../selectors";
import type { SettingDraft } from "../types";
import { SettingGroup } from "./setting-group";
import { SettingsSaveBar } from "./settings-save-bar";

/**
 * Layar Pengaturan Sistem (UC-O-25) — 12 pengaturan global dalam beberapa kartu
 * kategori, disunting sebagai SATU draf lalu disimpan sekali.
 *
 * Tiga keputusan yang menentukan bentuknya:
 *
 * 1. **Draf, bukan simpan-per-isian.** Bentuk yang sama dengan `owner/pricing/[id]`:
 *    satu tombol mengirim bulk `PUT /system-settings`. Menyimpan per isian berarti
 *    belasan permintaan yang bisa gagal separuh, dan owner tidak punya cara melihat
 *    mana yang gagal — form yang dimuat ulang tampak wajar seluruhnya.
 * 2. **Bentuk isian ditentukan `valueType` dari server**, bukan daftar kunci di klien;
 *    alasannya di `setting-field.tsx`.
 * 3. **Layar ini tidak punya route mock.** Sejak 13 Agu 2026 fitur baru langsung ke
 *    backend nyata: dengan `API_BASE_URL` kosong ia 404, dan itu bentuk yang dipilih
 *    sadar, bukan kerusakan.
 */
export function SettingsView({
  settings,
  canManage,
}: {
  settings: SystemSetting[];
  canManage: boolean;
}) {
  const saved = useMemo(() => initialDraft(settings), [settings]);
  const groups = useMemo(() => groupByCategory(settings), [settings]);

  const [draft, setDraft] = useState<SettingDraft>(saved);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Setelah Simpan berhasil, RSC memuat ulang daftarnya — draf ikut disetel ke keadaan
  // tersimpan yang baru, sehingga bar aksi berhenti menyatakan "2 perubahan belum
  // disimpan" untuk perubahan yang sudah tersimpan.
  useEffect(() => setDraft(saved), [saved]);

  const changes = countChanges(draft, saved);

  /**
   * Peringatan saat menutup tab dengan draf tersisa. Pengaturan diketik sedikit tapi
   * dibacakan ke orang lain (nama & alamat di kepala struk); kehilangannya diam-diam
   * berarti owner mengira sudah menggantinya padahal struk berikutnya masih yang lama.
   */
  useEffect(() => {
    if (changes === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changes]);

  const setValue = (key: string, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const reset = () => {
    setError(null);
    setDraft(saved);
  };

  const save = () => {
    setError(null);
    startTransition(async () => {
      const result = await saveSettingsAction(toItemsPayload(draft, saved));
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <SettingGroup
          key={group.category}
          group={group}
          draft={draft}
          disabled={!canManage || pending}
          onChange={setValue}
        />
      ))}

      {canManage ? (
        <SettingsSaveBar
          changes={changes}
          pending={pending}
          error={error}
          onReset={reset}
          onSave={save}
        />
      ) : (
        <p className="text-xs text-hint">
          Anda hanya dapat melihat pengaturan ini; perubahannya memerlukan izin
          pengelolaan pengaturan.
        </p>
      )}
    </div>
  );
}
