import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  OutletReceivableCard,
  OutstandingInvoicesCard,
  ReceiptHistoryCard,
  ReceivableCardSkeleton,
  ReceivableDetailHeader,
  getOutletReceivableView,
  getOutletView,
  listOutletReceiptsView,
  listOutstandingInvoicesView,
  parseReceivablesQuery,
} from "@/features/owner/receivables";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Detail piutang satu outlet (UC-O-20 langkah 4). Menjawab pertanyaan yang tak bisa
 * dijawab daftar: **tagihan MANA yang menyusun angka itu, dan yang mana yang paling
 * mendesak.**
 *
 * Tidak ada endpoint "detail piutang outlet" tunggal — §13.2 sengaja TIDAK dibuat supaya
 * aturan "mana yang dianggap beredar" hanya hidup di satu tempat. Halaman ini karena itu
 * merakit DUA sumber yang berdiri sendiri, masing-masing dalam `Suspense`-nya sendiri:
 *
 * 1. `GET /receivables?outletId=` — ringkasannya (§13.1);
 * 2. `GET /invoices?outletId=&status=UNPAID&status=PARTIAL` — barisnya (§8.4);
 * 3. `GET /receipts?outletId=` — riwayat pembayarannya (§8.5, ditambahkan 15 Agu 2026).
 *
 * Ketiganya boleh gagal SENDIRI-SENDIRI: kartu yang gagal tetap dirender ("—" pada
 * ringkasan, pesan gagal-muat di dalam kartu invoice) dan yang lain tetap terbaca. Outlet
 * yang ringkasannya gagal dihitung tetap layak dilihat daftar tagihannya — dan sebaliknya.
 *
 * Halaman ini berhenti BACA-SAJA pada 15 Agu 2026. Selama ~2 bulan tanpa trip, outlet
 * melunasi tagihan langsung ke owner dan tak ada satu pun layar yang bisa mencatatnya —
 * daftar piutang karena itu memajang tunggakan yang sebenarnya sudah dibayar, tanpa cara
 * menutupnya. Dua izin yang berbeda menjaga kedua aksinya, dan keduanya BUKAN izin yang
 * menjaga halaman ini: tanpa `receipt:create_office` tak ada kolom centang maupun tombol
 * catat, tanpa `receipt:void` tak ada tombol batalkan. Gate ini UX — otorisasinya tetap
 * di backend.
 *
 * `params` DAN `searchParams` sama-sama Promise (Next 16, di-await). `searchParams` dibaca
 * bukan untuk menyaring apa pun di sini, melainkan untuk merakit ulang tautan kembali ke
 * daftar yang persis ditinggalkan.
 */
export default async function ReceivableDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ outletId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(
    permissionForRoute("/owner/receivables/[outletId]"),
  );

  const [{ outletId }, sp] = await Promise.all([params, searchParams]);
  const query = parseReceivablesQuery(sp);

  return (
    <>
      {/*
        Judul halaman TETAP "Piutang Outlet", bukan nama outletnya. Nama itu hanya datang
        bersama data piutang yang dimuat di dalam Suspense — memakainya sebagai judul
        berarti menahan seluruh kepala halaman sampai permintaan itu selesai, lalu
        kehilangan judulnya sama sekali begitu permintaannya gagal. Namanya dipajang di
        kartu ringkasan, yang memang tahu kapan ia punya nama.
      */}
      <PageHeader title="Piutang Outlet" notificationSlot={<NotificationSlot />} />

      <div className="flex flex-col gap-4 p-4 lg:gap-5 lg:p-6">
        <ReceivableDetailHeader
          outletId={outletId}
          query={query}
          /**
           * `outlet:read` — keluarga izin yang BERBEDA dari `invoice:read` yang menjaga
           * halaman ini (§4.5 vs §8.4). Tautan yang pasti berakhir di `/403` tidak
           * ditawarkan, pola yang sama dengan kartu ber-gate di `/owner/outlets/[id]`.
           */
          canViewOutlet={hasPermission(user, PERMISSIONS.OUTLET_READ)}
        />

        <Suspense fallback={<ReceivableCardSkeleton rows={2} label="Memuat ringkasan piutang" />}>
          <SummarySection outletId={outletId} />
        </Suspense>

        <Suspense fallback={<ReceivableCardSkeleton rows={5} label="Memuat invoice beredar" />}>
          <InvoicesSection
            outletId={outletId}
            canRecordPayment={hasPermission(user, PERMISSIONS.RECEIPT_CREATE_OFFICE)}
          />
        </Suspense>

        <Suspense
          fallback={<ReceivableCardSkeleton rows={4} label="Memuat riwayat pembayaran" />}
        >
          <ReceiptsSection
            outletId={outletId}
            canVoid={hasPermission(user, PERMISSIONS.RECEIPT_VOID)}
          />
        </Suspense>
      </div>
    </>
  );
}

/**
 * Ringkasan piutang outlet. Endpoint ini SELALU membalas objek — outlet yang belum pernah
 * bertransaksi pun menjawab nol ber-`status: "PAID"` — jadi tidak ada keadaan "tidak
 * ditemukan" yang perlu dibedakan: yang ada hanya berhasil atau gagal-muat.
 */
async function SummarySection({ outletId }: { outletId: string }) {
  const receivable = await getOutletReceivableView(outletId);
  return <OutletReceivableCard receivable={receivable.ok ? receivable.data : undefined} />;
}

/**
 * Daftar invoice beredar. Urutannya dari BACKEND (`issuedAt` terbaru dulu) dan TIDAK
 * diurutkan ulang di sini — urutan klien hanya benar untuk satu halaman dan berbohong
 * begitu ada halaman kedua.
 */
async function InvoicesSection({
  outletId,
  canRecordPayment,
}: {
  outletId: string;
  canRecordPayment: boolean;
}) {
  /**
   * Nama outlet diambil BERBARENGAN dengan invoice-nya, bukan diturunkan dari kartu
   * ringkasan di atas: ringkasan itu hidup di Suspense LAIN, dan menunggu namanya berarti
   * menahan daftar tagihan sampai permintaan yang sama sekali berbeda selesai.
   *
   * Namanya dipakai dialog untuk menyebut outlet mana yang sedang dibayar — pemeriksaan
   * terakhir sebelum uang dicatat, sebab owner sampai ke sini dari daftar berisi banyak
   * outlet dan satu tab yang tertinggal terbuka sudah cukup untuk salah sasaran.
   *
   * Gagal SENDIRI tanpa menjatuhkan apa pun: `getOutletView` dijaga `outlet:read`, izin
   * yang BERBEDA dari `invoice:read` penjaga halaman ini, jadi 403 di sini adalah keadaan
   * yang wajar — dialognya lalu berbunyi "outlet ini".
   */
  const [invoices, outlet] = await Promise.all([
    listOutstandingInvoicesView(outletId),
    getOutletView(outletId),
  ]);

  return (
    <OutstandingInvoicesCard
      invoices={invoices.ok ? invoices.data.content : undefined}
      metadata={invoices.ok ? invoices.data.metadata : undefined}
      outletId={outletId}
      outletName={outlet.ok ? outlet.data.name : undefined}
      canRecordPayment={canRecordPayment}
      // Kartunya tetap dirender saat gagal; `LoadError` dirakit di lapisan app karena
      // hanya di sinilah bentuk `ApiFailure` (milik `src/server`) boleh dikenali.
      errorSlot={invoices.ok ? undefined : <LoadError failure={invoices} />}
    />
  );
}

/**
 * Riwayat pembayaran outlet. Suspense TERSENDIRI, seperti dua bagian di atasnya: riwayat
 * yang gagal dimuat tidak boleh ikut menjatuhkan daftar tagihan yang justru menjadi alasan
 * halaman ini dibuka.
 *
 * Kuitansi `VOID` sengaja TIDAK disaring keluar di sini maupun di `api/views.ts` — alasan
 * lengkapnya di `listOutletReceiptsView`.
 */
async function ReceiptsSection({
  outletId,
  canVoid,
}: {
  outletId: string;
  canVoid: boolean;
}) {
  const receipts = await listOutletReceiptsView(outletId);

  return (
    <ReceiptHistoryCard
      receipts={receipts.ok ? receipts.data.content : undefined}
      metadata={receipts.ok ? receipts.data.metadata : undefined}
      outletId={outletId}
      canVoid={canVoid}
      errorSlot={receipts.ok ? undefined : <LoadError failure={receipts} />}
    />
  );
}
