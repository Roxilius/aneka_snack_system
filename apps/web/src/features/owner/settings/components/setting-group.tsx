"use client";

import { LogoField } from "./logo-field";
import { SettingField } from "./setting-field";
import type { SettingDraft, SettingGroupView } from "../types";

/**
 * Satu-satunya pengaturan yang isiannya BUKAN diketik.
 *
 * Dikenali lewat kunci, bukan `valueType`: tipenya memang `URL`, tapi yang membedakannya
 * adalah nilainya wajib lahir dari unggahan kita sendiri — server menolak alamat lain.
 * Setelan `URL` berikutnya bisa saja sengaja menunjuk ke luar sistem, jadi memperlakukan
 * SELURUH tipe `URL` sebagai pengunggah akan salah pada yang berikutnya.
 */
const LOGO_KEY = "umkm_logo_url";

/** Satu kartu kategori — judul, keterangan grup, lalu isiannya. */
export function SettingGroup({
  group,
  draft,
  disabled,
  onChange,
}: {
  group: SettingGroupView;
  draft: SettingDraft;
  disabled: boolean;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-4 lg:p-5">
      <h2 className="text-base font-semibold">{group.title}</h2>
      {group.note ? <p className="mt-1 text-xs text-hint">{group.note}</p> : null}

      <div className="mt-2 divide-y divide-border">
        {group.settings.map((setting) =>
          setting.key === LOGO_KEY ? (
            <LogoField
              key={setting.key}
              value={draft[setting.key] ?? ""}
              disabled={disabled || !setting.editable}
              description={setting.description}
              onChange={onChange}
            />
          ) : (
            <SettingField
              key={setting.key}
              setting={setting}
              value={draft[setting.key] ?? ""}
              disabled={disabled}
              onChange={onChange}
            />
          ),
        )}
      </div>
    </section>
  );
}
