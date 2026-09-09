"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { AlertCircle, Loader2, ShieldAlert } from "lucide-react";
import { PERMISSIONS } from "@anekasnack/constants";
import type { RoleDetailParsed } from "@anekasnack/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/shared/lib/cn";
import { saveRolePermissionsAction } from "../actions";
import {
  countChanges,
  countChecked,
  groupPermissions,
  initialDraft,
  toPermissionIds,
} from "../selectors";
import type { PermissionGroupView, PermissionRowView, RolePermissionDraft } from "../types";

interface PermissionOption {
  id: string;
  resource: string;
  action: string;
  description?: string | null;
}

/**
 * Penyunting izin satu peran: SELURUH katalog izin sebagai daftar centang.
 *
 * Tiga keputusan yang menentukan bentuknya:
 *
 * 1. Seluruh izin ditampilkan, bukan hanya yang dimiliki peran ini. `PUT` mengganti
 *    seluruh kumpulan, jadi yang tak tampil tak bisa diberikan — dan daftar yang hanya
 *    memuat izin yang sudah ada membuat penambahan izin mustahil dilakukan dari layar.
 * 2. Perubahan tertahan sebagai DRAF; satu tombol mengirimnya sekali. Menyimpan per
 *    centang berarti puluhan permintaan yang bisa gagal separuh jalan, dan meninggalkan
 *    peran yang setengah lama setengah baru — persis keadaan yang dihindari
 *    replace-penuh.
 * 3. `user:manage` diperlakukan KHUSUS (UC-O-14 E2). Ia izin yang menjaga layar ini
 *    sendiri: mencabutnya dari peran terakhir yang memilikinya mengunci semua orang
 *    keluar, dan tak ada layar mana pun yang bisa mengembalikannya.
 */
export function RolePermissionEditor({
  role,
  permissions,
  canManage,
  isOwnRole,
}: {
  role: RoleDetailParsed;
  permissions: PermissionOption[];
  canManage: boolean;
  /** Peran yang sedang dipakai pengguna yang login — pembanding pagar penguncian-diri. */
  isOwnRole: boolean;
}) {
  const saved = useMemo(
    () => initialDraft(permissions, role.permissions),
    [permissions, role.permissions],
  );
  const groups = useMemo(() => groupPermissions(permissions), [permissions]);

  const [draft, setDraft] = useState<RolePermissionDraft>(saved);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Setelah Simpan berhasil, RSC memuat ulang peran — draf ikut disetel ke keadaan
  // tersimpan yang baru, sehingga bar aksi menghilang alih-alih terus menyatakan
  // "2 perubahan belum disimpan" untuk perubahan yang sudah tersimpan.
  useEffect(() => setDraft(saved), [saved]);

  const changes = countChanges(draft, saved);
  const checked = countChecked(draft);

  useEffect(() => {
    if (changes === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changes]);

  const selfManage = permissions.find(
    (p) => `${p.resource}:${p.action}` === PERMISSIONS.USER_MANAGE,
  );
  /**
   * Peran ini SEDANG kehilangan `user:manage` pada draf — bukan "tidak memilikinya".
   * Peran yang memang tak pernah punya izin itu tidak perlu diperingatkan apa pun.
   */
  const revokingSelfManage = Boolean(
    selfManage && saved[selfManage.id] && !draft[selfManage.id],
  );

  const toggle = (permissionId: string, next: boolean) => {
    setDraft((prev) => ({ ...prev, [permissionId]: next }));
  };

  const toggleGroup = (group: PermissionGroupView, next: boolean) => {
    setDraft((prev) => {
      const updated = { ...prev };
      for (const row of group.rows) {
        // Baris yang terkunci tidak ikut kendali massal: "Kosongkan grup" yang
        // diam-diam mencabut izin yang checkbox-nya sengaja dimatikan adalah pintu
        // belakang untuk pagar yang baru saja dipasang di baris sebelahnya.
        if (isLocked(row)) continue;
        updated[row.id] = next;
      }
      return updated;
    });
  };

  /** Baris yang tak boleh disentuh dari layar ini sama sekali. */
  const isLocked = (row: PermissionRowView): boolean =>
    isOwnRole && row.key === PERMISSIONS.USER_MANAGE && saved[row.id] === true;

  const reset = () => {
    setError(null);
    setDraft(saved);
  };

  const save = () => {
    setError(null);
    const permissionIds = toPermissionIds(draft);
    // Pagar E1 di klien: server menolak `permissionIds` kosong dengan
    // VALIDATION_FAILED, dan menghabiskan satu bolak-balik jaringan untuk mengetahui
    // hal yang sudah terlihat di layar bukan pertukaran yang sepadan.
    if (permissionIds.length === 0) {
      setError("Peran wajib punya minimal satu izin.");
      return;
    }
    startTransition(async () => {
      const result = await saveRolePermissionsAction(role.id, permissionIds);
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {revokingSelfManage ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-warning-soft bg-warning-soft/40 p-3 text-sm text-warning-strong"
        >
          <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            Setelah disimpan, peran ini kehilangan akses ke layar Pengguna serta Peran &amp;
            Izin. Bila ia satu-satunya peran yang memilikinya, penyimpanan akan ditolak
            server.
          </span>
        </p>
      ) : null}

      {groups.map((group) => (
        <PermissionGroup
          key={group.resource}
          group={group}
          draft={draft}
          disabled={!canManage || pending}
          isLocked={isLocked}
          onToggle={toggle}
          onToggleGroup={toggleGroup}
        />
      ))}

      {canManage ? (
        <SaveBar
          changes={changes}
          checked={checked}
          pending={pending}
          error={error}
          onReset={reset}
          onSave={save}
        />
      ) : (
        <p className="text-xs text-hint">
          Anda hanya bisa melihat izin peran ini — mengubahnya butuh izin{" "}
          <span className="tabular">{PERMISSIONS.USER_MANAGE}</span>.
        </p>
      )}
    </div>
  );
}

function PermissionGroup({
  group,
  draft,
  disabled,
  isLocked,
  onToggle,
  onToggleGroup,
}: {
  group: PermissionGroupView;
  draft: RolePermissionDraft;
  disabled: boolean;
  isLocked: (row: PermissionRowView) => boolean;
  onToggle: (permissionId: string, next: boolean) => void;
  onToggleGroup: (group: PermissionGroupView, next: boolean) => void;
}) {
  const checkedCount = group.rows.filter((row) => draft[row.id]).length;
  const allChecked = checkedCount === group.rows.length;

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-medium">{group.label}</h2>
          <p className="tabular text-xs text-muted-foreground">
            {checkedCount} dari {group.rows.length} izin
          </p>
        </div>
        {/* Kendali massal muncul mulai baris KEDUA — di atas satu baris ia cuma
            mengulang centang yang berdiri tepat di bawahnya. */}
        {group.rows.length > 1 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onToggleGroup(group, !allChecked)}
          >
            {allChecked ? "Kosongkan grup" : "Pilih semua"}
          </Button>
        ) : null}
      </header>

      <ul className="divide-y divide-border">
        {group.rows.map((row) => {
          const locked = isLocked(row);
          return (
            <li key={row.id} className="flex items-start gap-3 px-4 py-3">
              <Checkbox
                id={`perm-${row.id}`}
                className="mt-0.5"
                checked={draft[row.id] ?? false}
                disabled={disabled || locked}
                onCheckedChange={(next) => onToggle(row.id, next === true)}
              />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={`perm-${row.id}`}
                  className={cn(
                    "block text-sm",
                    locked ? "text-muted-foreground" : "cursor-pointer",
                  )}
                >
                  {row.label}
                </label>
                <p className="tabular truncate text-xs text-muted-foreground">{row.key}</p>
                {locked ? (
                  <p className="mt-1 text-xs text-warning-strong">
                    Terkunci: ini peran Anda sendiri. Mencabutnya akan mengunci Anda keluar
                    dari layar ini, dan tak ada layar lain yang bisa mengembalikannya.
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Bar aksi menempel di BAWAH layar (`sticky`) dan menyebut BERAPA perubahan — bukan
 * sekadar "ada perubahan", yang tak memberi tahu owner apakah ia menambah satu izin atau
 * tak sengaja mengosongkan satu grup. Jumlah izin aktif ikut disebut karena itulah angka
 * yang akan terbaca di daftar peran setelah disimpan.
 */
function SaveBar({
  changes,
  checked,
  pending,
  error,
  onReset,
  onSave,
}: {
  changes: number;
  checked: number;
  pending: boolean;
  error: string | null;
  onReset: () => void;
  onSave: () => void;
}) {
  const dirty = changes > 0;

  return (
    <div
      className={cn(
        "sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-border bg-card/95 px-4 py-3 backdrop-blur",
        "lg:-mx-6 lg:flex-row lg:items-center lg:justify-between lg:px-6",
      )}
    >
      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 text-sm text-danger-strong lg:items-center"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 lg:mt-0" />
          {error}
        </p>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          {dirty ? (
            <>
              <span className="tabular font-medium text-foreground">{changes}</span> perubahan
              belum disimpan
            </>
          ) : (
            "Semua perubahan tersimpan"
          )}
          <Badge variant="secondary" className="tabular">
            {checked} izin aktif
          </Badge>
        </p>
      )}

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1 lg:flex-none"
          onClick={onReset}
          disabled={!dirty || pending}
        >
          Batalkan
        </Button>
        {/*
          Simpan tetap HIDUP saat seluruh centang dikosongkan — sebabnya dikatakan bar
          setelah ditekan, bukan disembunyikan di balik tombol mati tanpa keterangan.
        */}
        <Button
          type="button"
          className="flex-1 lg:flex-none"
          onClick={onSave}
          disabled={!dirty || pending}
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Menyimpan…
            </>
          ) : (
            "Simpan perubahan"
          )}
        </Button>
      </div>
    </div>
  );
}
