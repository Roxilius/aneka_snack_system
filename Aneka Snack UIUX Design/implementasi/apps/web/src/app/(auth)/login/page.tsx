import { redirect } from "next/navigation";
import { LoginForm, getSessionUser } from "@/features/auth";
import { ThemeToggle } from "@/shared/ui/theme-toggle";

/**
 * Halaman Login web (Owner & Warehouse) — komposisi 1c full-bleed.
 * Tanpa pemilihan role: tujuan ditentukan dari `user.role.name` sesudah login
 * (POST /auth/login body `platform: "WEB"`, lihat API_CONTRACT §2.1).
 */
export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/");

  return (
    <div className="relative min-h-screen">
      {/* Lapisan foto full-bleed (kanan). Disembunyikan di layar kecil. */}
      <div className="login-cover pointer-events-none absolute inset-y-0 right-0 hidden w-[62%] sm:block">
        <span className="absolute bottom-6 right-6 rounded-md bg-background/85 px-2.5 py-1.5 font-mono text-[11px] text-decor">
          foto — van canvasing / rak snack di outlet
        </span>
      </div>

      {/* Gradasi supaya form tetap terbaca di atas foto. */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-full sm:w-[58%] bg-background sm:bg-[linear-gradient(90deg,var(--background)_0%,var(--background)_76%,transparent_100%)]" />

      <div className="absolute right-5 top-5 z-10 sm:right-7 sm:top-7">
        <ThemeToggle />
      </div>

      <main className="relative z-10 flex min-h-screen items-center px-6 sm:px-10 lg:pl-[7.5rem]">
        <div className="w-full max-w-[27rem]">
          <div className="mb-7 flex items-center gap-3 sm:mb-9">
            <span
              aria-hidden
              className="flex size-10 items-center justify-center rounded-lg bg-primary font-display text-base font-bold text-primary-foreground"
            >
              AS
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-semibold text-foreground">Aneka Snack Minang</span>
              <span className="text-xs text-hint">Back Office · Owner &amp; Gudang</span>
            </span>
          </div>

          <LoginForm />
        </div>
      </main>
    </div>
  );
}
