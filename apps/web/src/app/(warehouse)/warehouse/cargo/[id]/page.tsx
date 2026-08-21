import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  buildCargoHref,
  CargoDetail,
  CargoDetailSkeleton,
  getCargoShipmentView,
  parseCargoQuery,
  productIdsOf,
  resolveProductNamesView,
} from "@/features/warehouse/cargo";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Rincian satu kiriman cargo (§6.2) — baca-saja.
 *
 * Rute TAK-BERMENU: ia selalu tentang SATU kiriman, dan entri menu tanpa id hanya bisa
 * membawa pengguna ke halaman yang tak tahu kiriman mana. Pintu masuknya tautan
 * "Rincian" di setiap kartu `/warehouse/cargo`.
 *
 * Dijaga `cargo:read`, sama dengan daftarnya — isinya memang bagian dari daftar itu.
 *
 * **Kenapa halaman, bukan panel `?shipment=`.** Bentuk sebelumnya membaca rinciannya dari
 * respons DAFTAR yang kebetulan sudah dimuat, sebab `GET /cargo/shipments/{id}` belum ada.
 * Akibatnya membuka rincian memicu Suspense ulang seluruh daftar untuk aksi yang sekadar
 * "lihat saja", dan kiriman di luar halaman yang sedang dibuka tak bisa ditampilkan sama
 * sekali — tautan yang dikirim ke staf lain diam-diam membuka daftar tanpa panel. Sejak
 * endpoint detailnya ada, halaman ini membacanya sendiri dan id apa pun bisa dibuka
 * langsung.
 */
export default async function CargoDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermissionPage(permissionForRoute("/warehouse/cargo/[id]"));
  const { id } = await params;

  /**
   * Query daftar dibaca HANYA untuk merakit tautan kembali — halaman ini memuat kirimannya
   * dari `id`, bukan dari penyaringan. Ia dititipkan oleh tautan "Rincian" supaya gudang
   * yang sedang menelusuri halaman 3 tidak terlempar ke halaman 1 setiap kali membuka satu
   * kiriman. URL tanpa query tetap sah: `parseCargoQuery` membuang yang tak dikenal dan
   * menghasilkan daftar penuh, yang memang tujuan yang benar bagi tautan yang dibagikan.
   */
  const listQuery = parseCargoQuery(await searchParams);

  return (
    <>
      <PageHeader title="Rincian Cargo" subtitle="Surat jalan & jumlah yang benar-benar diterima" />
      <div className="flex flex-col gap-4 p-4 lg:p-6">
        <BackLink href={buildCargoHref(listQuery, { page: listQuery.page })} />
        <Suspense fallback={<CargoDetailSkeleton />}>
          <CargoData id={id} />
        </Suspense>
      </div>
    </>
  );
}

async function CargoData({ id }: { id: string }) {
  const shipment = await getCargoShipmentView(id);
  if (!shipment.ok) {
    // 404 → halaman "tidak ditemukan" Next, BUKAN kotak gagal-muat: id yang salah ketik
    // atau kiriman yang sudah dihapus bukan gangguan sementara yang layak dicoba lagi.
    if (shipment.status === 404) notFound();
    return <LoadError failure={shipment} />;
  }

  /**
   * Nama produk baru bisa dicari SESUDAH kirimannya ada — id-nya memang datang dari
   * respons itu, jadi ia tak bisa diparalelkan dengan permintaan di atasnya. Kegagalan
   * pencarian TIDAK menjatuhkan halaman: angka terima dan selisihnya sudah ada, dan yang
   * hilang hanya namanya.
   */
  const productNames = await resolveProductNamesView(productIdsOf(shipment.data));

  return <CargoDetail shipment={shipment.data} productNames={productNames} />;
}

function BackLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="size-4" />
      Kembali ke daftar cargo
    </Link>
  );
}
