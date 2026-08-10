import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Layar "sedang dibangun" untuk rute yang sudah ada di navigasi tapi fiturnya belum jadi.
 *
 * Ada karena `shared/nav/nav-config.ts` adalah peta fitur lengkap (OWNER_FLOW §7 / PRD §7.2)
 * sementara implementasinya menyusul bertahap — tanpa halaman ini, setiap entri menu yang
 * permission-nya dimiliki user berujung 404, yang terbaca sebagai aplikasi rusak, bukan
 * fitur yang belum ada.
 *
 * SATU komponen dipakai semua rute tersebut. Saat sebuah fitur digarap, halamannya tinggal
 * berhenti memanggil komponen ini dan diisi slice sungguhan (pola referensi: `owner/products`)
 * — komponen ini tidak perlu disentuh, dan hilang sendiri ketika rute terakhir selesai.
 *
 * Lapisan `shared/` (sejajar `load-error.tsx`): tanpa impor `features/*`, UI netral sesuai
 * fase — jangan investasikan usaha estetika di sini.
 */
export function UnderConstruction({
  title,
  note,
  pendingBackend = false,
}: {
  /** Nama fitur, biasanya sama dengan label di `nav-config`. */
  title: string;
  /** Konteks tambahan, mis. referensi bab kontrak atau ketergantungan antar fitur. */
  note?: string;
  /** Tandai fitur yang endpoint backend-nya juga belum ada (🔶 di `docs/DEV_TASKS.md`). */
  pendingBackend?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title} — sedang dibangun</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <p>
          Navigasi dan hak akses layar ini sudah aktif, tetapi tampilannya belum dibuat. Fitur
          menyusul mengikuti pola slice referensi (Produk).
        </p>
        {note && <p>{note}</p>}
        {pendingBackend && (
          <p className="text-xs text-hint">
            Menunggu endpoint backend — lihat status modul di <code>docs/DEV_TASKS.md</code>.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
