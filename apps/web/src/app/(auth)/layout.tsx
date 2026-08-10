/**
 * Shell grup `(auth)` — komposisi Login **1c (full-bleed foto)**.
 * Layout hanya menyediakan kanvas penuh; komposisi kiri/kanan diatur `login/page.tsx`
 * supaya halaman auth lain (mis. reset password nanti) bisa memakai kanvas yang sama.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="relative min-h-screen overflow-hidden bg-background">{children}</div>;
}
