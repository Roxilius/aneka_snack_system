import { createTitipPayloadSchema } from "@anekasnack/contracts";
import type { StockTitip, StockTitipItem, TitipPlaceType } from "@anekasnack/types";
import { enqueueMutation } from "./enqueue-mutation";
import { kunciStok, type StockSnapshotPort } from "../ports";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { FieldMutationError, type RecordExpenseDeps } from "./record-expense";

/**
 * Menitipkan barang (§6.4) — **titip = parkir stok, BUKAN konsinyasi**: barangnya tidak
 * dijual, dan bertahan lintas-trip.
 *
 * Memenuhi ketiga kriteria usecase (conventions.md §4.6): menyangkut INTEGRITAS STOK
 * (barang keluar van dan berpindah ke tangan orang lain), TIDAK REVERSIBEL (satu-satunya
 * jalan pulang adalah dokumen ambil-titipan tersendiri), dan mustahil diuji lewat UI
 * karena melewati antrean offline.
 *
 * Yang TIDAK dilakukan di sini: menggabungkan baris untuk produk yang sama. Dua kardus di
 * satu tempat adalah dua baris, dan itulah bentuk yang benar — penggabungannya jadi
 * movement per (produk, kondisi) urusan backend. Menggabungkan di klien menghapus label
 * kemasan yang justru jadi alasan packing list ada (jebakan #7 brief §6).
 */

/**
 * Sama dengan usecase lapangan lain, DITAMBAH potret saldo van: penitipan adalah
 * satu-satunya jalur di aplikasi ini yang MENGELUARKAN barang dari van, jadi ia satu-satunya
 * yang bisa ditolak server karena stok kurang.
 */
export type CreateTitipDeps = RecordExpenseDeps & { stock: StockSnapshotPort };

export interface CreateTitipInput {
  /** Van, atau lokasi transit cargo bila sisa kiriman langsung dititipkan di loket. */
  sourceLocationId: string;
  titipPlace: { name: string; type: TitipPlaceType };
  items: StockTitipItem[];
  notes?: string | null;
  titipedAt?: string | null;
}

/**
 * Nama Indonesia tiap field payload, dipakai saat skema menolak dokumennya.
 *
 * `titipPlace.name` ada di sini karena ia satu-satunya isian bebas di layar penitipan dan
 * paling sering kosong — pesan zod mentahnya ("Too small…") tak menyebut isian mana pun,
 * sehingga sales membaca penolakan yang benar tentang isian yang tak ia ketahui.
 */
const LABEL_FIELD: PetaLabelField = {
  "titipPlace.name": "Nama tempat",
  "titipPlace.type": "Jenis tempat",
  items: "Daftar kemasan",
  "items.qty": "Jumlah yang dititipkan",
  "items.productId": "Produk yang dipilih",
  "items.condition": "Kondisi kemasan",
  "items.packageType": "Jenis kemasan",
  sourceLocationId: "Lokasi asal barang",
  tripId: "Trip berjalan",
};

export function createTitip(deps: CreateTitipDeps, input: CreateTitipInput): StockTitip {
  const { outbox, cache, trip, clock, id, stock } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — penitipan tidak bisa dicatat.");
  }
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError("Trip belum berangkat; belum ada muatan untuk dititipkan.");
  }

  /*
   * Ditolak SEBELUM mengantre bila jumlahnya melebihi isi van.
   *
   * Diperiksa per (PRODUK, KONDISI), bukan per produk saja: ketiga kondisi boleh
   * dititipkan — dan memang harus bisa, sebab van yang penuh barang OBBF/rusak tidak
   * menyisakan tempat untuk barang jualan — tetapi menitipkan 10 pcs rusak dari van yang
   * hanya berisi 10 pcs bagus tetap dokumen yang pasti ditolak server.
   *
   * Dijumlahkan per pasangan lebih dulu, bukan diperiksa per baris: dua kardus produk &
   * kondisi yang sama masing-masing bisa terlihat aman padahal totalnya melewati saldo —
   * jebakan yang sama sudah ditulis di layar Muat Van web.
   *
   * Saldo di perangkat bisa BASI, jadi pagar ini menolak yang jelas salah — bukan menjamin
   * yang lolos pasti diterima. Otoritasnya tetap server (`STOCK_INSUFFICIENT` 422).
   */
  const tersedia = stock.qtyByProductCondition(input.sourceLocationId);
  const diminta = new Map<string, { qty: number; nama: string; kondisi: string }>();
  for (const item of input.items) {
    const kunci = kunciStok(item.productId, item.condition);
    const baris = diminta.get(kunci) ?? {
      qty: 0,
      nama: item.productName?.trim() || "",
      kondisi: item.condition,
    };
    baris.qty += item.qty;
    if (!baris.nama && item.productName) baris.nama = item.productName;
    diminta.set(kunci, baris);
  }
  const kurang = [...diminta.entries()]
    .filter(([kunci, baris]) => baris.qty > (tersedia[kunci] ?? 0))
    .map(([kunci, baris]) => {
      const nama = baris.nama || "Produk tanpa nama";
      // Kondisi ikut disebut: "kurang 10" pada produk yang saldo bagusnya memang cukup
      // hanya membingungkan bila yang kurang ternyata yang OBBF.
      return `${nama} (${baris.kondisi}: diminta ${baris.qty}, di van ${tersedia[kunci] ?? 0})`;
    });
  if (kurang.length > 0) {
    throw new FieldMutationError(
      `Jumlah melebihi isi van: ${kurang.join("; ")}. Kurangi jumlahnya, atau tarik layar Muatan van untuk menyegarkan saldo.`,
    );
  }

  const titipedAt = input.titipedAt ?? clock.now().toISOString();
  const payload = {
    tripId: current.id,
    sourceLocationId: input.sourceLocationId,
    titipPlace: input.titipPlace,
    titipedAt,
    notes: input.notes ?? null,
    // `id` dibuang: baris ini belum pernah ada di server, dan mengirim id klien untuk
    // sesuatu yang server terbitkan sendiri hanya akan diabaikan diam-diam.
    items: input.items.map(({ id: _abaikan, productName: _nama, pickedQty: _diambil, ...rest }) => rest),
    createdTz: clock.timeZone(),
  };

  const parsed = createTitipPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data penitipan tidak sah."),
    );
  }

  const entry = enqueueMutation(
    { outbox, clock, id },
    { entity: "TITIP", endpoint: "/api/stock/titips", method: "POST", payload: parsed.data },
  );

  const titip: StockTitip = {
    // Ditautkan ke entri outbox — alasannya sama dengan `record-expense`.
    id: entry.clientId,
    tripId: current.id,
    sourceLocationId: input.sourceLocationId,
    /**
     * Kosong sampai server menjawab: lokasi `CARGO_TITIP` DIBUAT-atau-DITEMUKAN server dari
     * nama tempat, jadi perangkat memang belum tahu id-nya. Mengarang id di sini akan
     * membuat baris lokal menunjuk lokasi yang tidak ada.
     */
    titipLocationId: "",
    titipPlaceName: input.titipPlace.name,
    titipedAt,
    notes: payload.notes,
    status: "OPEN",
    items: input.items.map((item) => ({ ...item, pickedQty: 0 })),
    createdTz: payload.createdTz,
  };
  cache.insertPendingTitip(titip);
  return titip;
}
