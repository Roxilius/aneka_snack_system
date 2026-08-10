import Link from "next/link";
import { ERROR_MESSAGES } from "@anekasnack/constants";

/**
 * Akses ditolak — tujuan `requirePermissionPage` saat sesi SAH tapi permission kurang.
 * Dipisahkan dari /login supaya user tidak memantul di halaman login (yang me-redirect
 * balik ke "/" karena sesinya ada) dan supaya pesannya jujur: yang kurang adalah hak,
 * bukan kredensial. Pesan diambil dari katalog §16.2 agar seragam dengan jalur API.
 */
export default function ForbiddenPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-8">
      <h1 className="text-2xl font-semibold">403</h1>
      <p className="text-sm text-muted-foreground">{ERROR_MESSAGES.PERMISSION_DENIED}.</p>
      <Link href="/" className="text-sm text-primary underline">
        Kembali ke halaman awal
      </Link>
    </div>
  );
}
