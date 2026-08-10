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
    <div className="relative min-h-[100svh]">
      {/* Lapisan foto full-bleed (kanan). Disembunyikan di layar kecil (form ambil layar penuh). */}
      <div className="login-cover pointer-events-none absolute inset-y-0 right-0 hidden w-[50%] md:block lg:w-[56%] xl:w-[60%]" />

      {/* Gradasi supaya form tetap terbaca di atas foto (hanya di md ke atas). */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-full bg-background md:w-[54%] lg:w-[48%] md:bg-[linear-gradient(90deg,var(--background)_0%,var(--background)_72%,transparent_100%)]" />

      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <main className="relative z-10 flex min-h-[100svh] items-center justify-center px-5 py-10 sm:px-8 md:justify-start md:px-12 lg:pl-[6rem] xl:pl-[8rem]">
        <div className="w-full max-w-[25rem] sm:max-w-[26rem]">
          <div className="mb-7 flex items-center gap-3 sm:mb-9">
            <span
              aria-hidden
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary font-display text-base font-bold text-primary-foreground"
            >
              AS
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-sm font-semibold text-foreground">Aneka Snack Minang</span>
              <span className="truncate text-xs text-hint">Back Office · Owner &amp; Gudang</span>
            </span>
          </div>

          <LoginForm />
        </div>
      </main>
    </div>
  );
}
