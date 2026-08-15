import Link from "next/link";
import { ChevronRight, Inbox, PackageCheck, TriangleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";

/**
 * Nilai satu antrean:
 * - `number` — cacah dari backend;
 * - `null` — GAGAL dimuat. Tetap ditampilkan, karena banner yang diam saat gagal berbunyi
 *   persis seperti banner yang diam karena tidak ada pekerjaan. Diam yang salah di sini
 *   berarti permintaan top-up menunggu tanpa ada yang tahu;
 * - `undefined` — pengguna TIDAK berhak melihatnya. Dihilangkan sepenuhnya, bukan
 *   ditampilkan kosong: baris kosong permanen sekaligus mengiklankan pekerjaan yang bukan
 *   urusannya. Pola yang sama dipakai kartu di `/owner/outlets/[id]`.
 */
export type QueueCount = number | null | undefined;

/**
 * Banner antrean gudang — pekerjaan yang MENUNGGU, didatangkan ke layar pertama.
 *
 * Ada karena §14.2 seluruhnya bercerita tentang stok: dashboard yang hanya memajang nilai
 * persediaan membuat staf gudang harus INGAT SENDIRI untuk membuka Top-up Inbox dan daftar
 * Trip. Pola "pekerjaan yang menunggu didatangkan, bukan disembunyikan di tab" diambil dari
 * banner antrean persetujuan di `/owner/outlets`.
 *
 * Angkanya BUKAN bagian dari `GET /dashboard/warehouse` — ia dirakit di lapisan `app` dari
 * dua endpoint yang sudah ada, sebab `features/*` dilarang saling impor. Komponen ini
 * karena itu hanya menerima angka jadi dan tidak tahu dari mana asalnya.
 *
 * Seluruhnya nol / tak berhak → banner TIDAK dirender sama sekali. Banner "tidak ada
 * pekerjaan" yang selalu tampil akan berhenti dibaca, dan justru pada hari ia berisi.
 */
export function WarehouseQueueBanner({
  pendingTopups,
  tripsToLoad,
}: {
  pendingTopups: QueueCount;
  /**
   * Trip berstatus `PLANNED`. Itu PERSIS himpunan "belum dimuat": memuat vannya yang
   * menaikkan trip ke `IN_PROGRESS`, jadi trip berjalan sudah pasti pernah dimuat.
   */
  tripsToLoad: QueueCount;
}) {
  const items = [
    pendingTopups !== undefined && pendingTopups !== 0
      ? {
          key: "topup",
          icon: Inbox,
          count: pendingTopups,
          label: "permintaan top-up menunggu jawaban",
          href: "/warehouse/topup-requests?status=PENDING",
          cta: "Buka inbox",
        }
      : null,
    tripsToLoad !== undefined && tripsToLoad !== 0
      ? {
          key: "trip",
          icon: PackageCheck,
          count: tripsToLoad,
          label: "trip menunggu vannya dimuat",
          href: "/warehouse/trips?status=PLANNED",
          cta: "Buka daftar trip",
        }
      : null,
  ].filter((it) => it !== null);

  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-warning-soft bg-warning-soft/40 p-3 sm:p-4">
      <h2 className="flex items-center gap-2 text-[0.8rem] font-semibold text-warning-strong">
        <TriangleAlert className="size-4 shrink-0" />
        Menunggu dikerjakan
      </h2>
      <ul className="flex flex-col gap-1.5">
        {items.map(({ key, ...row }) => (
          <QueueRow key={key} {...row} />
        ))}
      </ul>
    </section>
  );
}

function QueueRow({
  icon: Icon,
  count,
  label,
  href,
  cta,
}: {
  icon: LucideIcon;
  count: number | null;
  label: string;
  href: string;
  cta: string;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8rem]">
      <Icon className="size-3.5 shrink-0 text-warning-strong" />
      {count === null ? (
        // Gagal dimuat: sebutkan apa yang tidak diketahui, jangan mengarang nol.
        <span className="text-muted-foreground">
          Jumlah {label} tidak bisa dimuat
        </span>
      ) : (
        <span>
          <span className="tabular font-semibold">{count}</span> {label}
        </span>
      )}
      <Link
        href={href}
        className="ml-auto flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary-strong hover:underline"
      >
        {cta}
        <ChevronRight className="size-3.5" />
      </Link>
    </li>
  );
}
