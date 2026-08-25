import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  ActivityBalanceCard,
  ActivityDetailView,
  ActivityFocCard,
  ActivityInvoiceCard,
  ActivityQuotationCard,
  ActivityReceiptCard,
  TripCardSkeleton,
  getActivityView,
  listActivityBalanceView,
  listActivityFocView,
  listActivityInvoicesView,
  listActivityQuotationsView,
  listActivityReceiptsView,
} from "@/features/owner/trips";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";

/**
 * Detail satu kunjungan — UC-O-18(a).
 *
 * Menjawab "kunjungan ini menghasilkan apa": identitas & waktu, catatan sales, bukti
 * foto, lalu EMPAT kartu berurutan sesuai alur dokumennya — serah-terima barang
 * (quotation) → tagihan (invoice) → pembayaran diterima (kuitansi) → barang gratis
 * (FOC).
 *
 * **Empat sumber, empat Suspense.** Keempatnya endpoint yang berbeda, dan menunggu
 * semuanya selesai sebelum merender apa pun membuat bagian yang cepat ikut menunggu
 * bagian yang lambat. Sebagai slot terpisah, kelambatan maupun kegagalan salah satu
 * berhenti di kartunya sendiri — pola yang sama dengan `owner/outlets/[id]`.
 *
 * Ketiga kartu uang digating `invoice:read` TERPISAH dari `activity:read` yang menjaga
 * halaman: keduanya izin berbeda, dan pemegang hak melihat kunjungan tidak otomatis
 * berhak melihat nilai uangnya. Ketiganya DIHILANGKAN (bukan dikosongkan) bila tak
 * berhak — kartu kosong permanen terbaca rusak sekaligus mengiklankan angka yang bukan
 * haknya. Kartu FOC tidak ikut digating: ia dilayani `activity:read`, izin yang sama
 * dengan penjaga halaman ini.
 */
export default async function ActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const user = await requirePermissionPage(PERMISSIONS.ACTIVITY_READ);
  const { id, activityId } = await params;
  const canReadDocuments = hasPermission(user, PERMISSIONS.INVOICE_READ);

  return (
    <>
      <PageHeader title="Detail Kunjungan" />
      <div className="flex flex-col gap-4 p-4 lg:p-6">
        <Link
          href={`/owner/trips/${id}/activities`}
          className="flex w-fit items-center gap-1 text-sm font-medium text-primary-strong hover:underline"
        >
          <ChevronLeft className="size-4" />
          Kembali ke daftar kunjungan
        </Link>

        <Suspense fallback={<TripCardSkeleton lines={6} />}>
          <ActivityData activityId={activityId} canReadDocuments={canReadDocuments} />
        </Suspense>
      </div>
    </>
  );
}

/**
 * Identitas kunjungan — satu-satunya sumber yang ditunggu sebelum halaman punya isi.
 *
 * Kartu-kartu dokumennya TIDAK ikut di-`await` di sini: masing-masing dirakit sebagai
 * slot ber-Suspense sendiri di bawah, sehingga `/quotations` atau `/receipts` yang mati
 * tidak menahan — apalagi menjatuhkan — bagian halaman yang sudah siap.
 */
async function ActivityData({
  activityId,
  canReadDocuments,
}: {
  activityId: string;
  canReadDocuments: boolean;
}) {
  const activity = await getActivityView(activityId);

  if (!activity.ok) {
    // 404 dibedakan dari gagal-muat: kunjungan yang tidak ada memang halaman yang tidak
    // ada, sedangkan server rusak layak menawarkan "coba lagi".
    if (activity.status === 404) notFound();
    return <LoadError failure={activity} />;
  }

  // Kedua sifat ini milik KUNJUNGAN, bukan milik dokumennya, jadi diteruskan dari sini:
  // kartu serah-terima memakainya untuk membedakan tiga sebab daftar kosong.
  const closed = activity.data.serviceType === "CLOSED";
  const canceled = activity.data.status === "CANCELED";

  return (
    <ActivityDetailView
      activity={activity.data}
      quotationSlot={
        canReadDocuments ? (
          <Suspense fallback={<TripCardSkeleton lines={3} />}>
            <ActivityQuotationData
              activityId={activityId}
              closed={closed}
              canceled={canceled}
            />
          </Suspense>
        ) : undefined
      }
      balanceSlot={
        <Suspense fallback={<TripCardSkeleton lines={3} />}>
          <ActivityBalanceData activityId={activityId} />
        </Suspense>
      }
      invoiceSlot={
        canReadDocuments ? (
          <Suspense fallback={<TripCardSkeleton lines={3} />}>
            <ActivityInvoiceData activityId={activityId} />
          </Suspense>
        ) : undefined
      }
      receiptSlot={
        canReadDocuments ? (
          <Suspense fallback={<TripCardSkeleton lines={3} />}>
            <ActivityReceiptData activityId={activityId} />
          </Suspense>
        ) : undefined
      }
      focSlot={
        <Suspense fallback={<TripCardSkeleton lines={3} />}>
          <ActivityFocData activityId={activityId} />
        </Suspense>
      }
    />
  );
}

/**
 * Retur barang kunjungan ini. Gagal-muat berhenti di dalam kartunya.
 *
 * <b>TIDAK digating `invoice:read`</b>, berbeda dari ketiga kartu uang di bawahnya: retur
 * adalah pergerakan BARANG, dan endpointnya sendiri dijaga `balance_stock:read`. Menguncinya
 * di balik izin uang akan menyembunyikan pertanggungjawaban stok dari peran yang justru
 * bertugas mengawasinya.
 */
async function ActivityBalanceData({ activityId }: { activityId: string }) {
  const balance = await listActivityBalanceView(activityId);
  return <ActivityBalanceCard documents={balance.ok ? balance.data.content : null} />;
}

/** Serah-terima barang kunjungan ini. Gagal-muat berhenti di dalam kartunya. */
async function ActivityQuotationData({
  activityId,
  closed,
  canceled,
}: {
  activityId: string;
  closed: boolean;
  canceled: boolean;
}) {
  const quotations = await listActivityQuotationsView(activityId);
  return (
    <ActivityQuotationCard
      quotations={quotations.ok ? quotations.data.content : null}
      closed={closed}
      canceled={canceled}
    />
  );
}

/** Tagihan yang terbit dari kunjungan ini. */
async function ActivityInvoiceData({ activityId }: { activityId: string }) {
  const invoices = await listActivityInvoicesView(activityId);
  return <ActivityInvoiceCard invoices={invoices.ok ? invoices.data.content : null} />;
}

/**
 * Uang yang diterima untuk invoice kunjungan ini — DUA langkah, dan urutannya wajib.
 *
 * `GET /receipts` menyaring per `invoiceId`, sebab `sales.receipts` sengaja tak punya
 * `activity_id` (§8.5): satu kuitansi boleh melunasi beberapa invoice dari kunjungan
 * yang berbeda-beda. Jadi daftar invoice harus ada lebih dulu — tanpa id-nya, tak ada
 * pertanyaan yang bisa diajukan sama sekali.
 *
 * Panggilan `listActivityInvoicesView` di sini adalah yang KEDUA dalam satu render
 * (kartu invoice di atas sudah memanggilnya dengan argumen yang sama), dan itu tidak
 * menambah permintaan HTTP: fungsinya dibungkus React `cache()` justru untuk pemakaian
 * ini. Bila kelak hanya satu tempat yang memanggilnya, pembungkus itu kehilangan
 * gunanya dan sebaiknya dibuang alih-alih dibiarkan sebagai mekanisme yang tak
 * mengerjakan apa-apa.
 *
 * Daftar invoice yang GAGAL dimuat tidak diteruskan sebagai "nol invoice": kunjungan
 * yang belum menagih dan kunjungan yang datanya tak sampai adalah dua hal berbeda, dan
 * kartunya memilih kalimat yang berbeda pula.
 */
async function ActivityReceiptData({ activityId }: { activityId: string }) {
  const invoices = await listActivityInvoicesView(activityId);
  if (!invoices.ok) return <ActivityReceiptCard receipts={null} invoiceCount={null} />;

  const invoiceIds = invoices.data.content.map((invoice) => invoice.id);
  const receipts = await listActivityReceiptsView(invoiceIds);

  return (
    <ActivityReceiptCard
      receipts={receipts.ok ? receipts.data : null}
      invoiceCount={invoiceIds.length}
    />
  );
}

/** Barang gratis kunjungan ini (UC-O-18a). Gagal-muat berhenti di dalam kartunya. */
async function ActivityFocData({ activityId }: { activityId: string }) {
  const foc = await listActivityFocView(activityId);
  return <ActivityFocCard page={foc.ok ? foc.data : null} />;
}
