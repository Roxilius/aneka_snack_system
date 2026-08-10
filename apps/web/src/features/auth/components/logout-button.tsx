"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { logoutAction } from "../actions";

/**
 * Tombol keluar — ikon saja (label lewat `title`/`aria-label`) supaya baris identitas
 * di kaki sidebar tetap ringkas. Saat proses berjalan ikonnya berdenyut.
 *
 * Dirakit sebagai `logoutSlot` di lapisan app; `shared/ui/app-shell` tidak boleh
 * mengimpor komponen ini (arah dependensi ditegakkan ESLint).
 */
export function LogoutButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      title="Keluar"
      aria-label="Keluar"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await logoutAction();
          router.replace("/login");
          router.refresh();
        })
      }
      className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-danger disabled:opacity-60"
    >
      <LogOut className={pending ? "size-4 animate-pulse" : "size-4"} />
    </button>
  );
}
