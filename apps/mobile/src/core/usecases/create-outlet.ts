import { createOutletPayloadSchema } from "@anekasnack/contracts";
import type { Outlet } from "@anekasnack/types";
import { enqueueMutation } from "./enqueue-mutation";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { FieldMutationError, type RecordExpenseDeps } from "./record-expense";

/**
 * Mendaftarkan outlet baru dari lapangan (UC-S-05).
 *
 * <b>Kenapa ia usecase, bukan sekadar screen → service.</b> Ia melahirkan ENTITAS INDUK
 * yang langsung ditunjuk dokumen uang: kunjungan, slip, dan tagihan berikutnya semuanya
 * menunjuk id yang lahir di sini. Ia juga tidak reversibel dari lapangan begitu terkirim,
 * dan jalurnya melewati antrean offline — ketiga kriteria conventions.md §4.6.
 *
 * <h2>Outlet lahir ACTIVE, tanpa menunggu siapa pun</h2>
 * Persetujuan owner DICABUT 2 Sep 2026. Outlet yang didaftarkan sales adalah kedai di
 * daerah tanpa jaringan, dan koordinasinya sudah terjadi di luar sistem (telepon ke owner)
 * SEBELUM form ini dibuka — data masternya sudah disepakati. Gerbang persetujuan karena itu
 * tidak menambah kendali apa pun; ia hanya menahan sales yang sedang berdiri di depan toko,
 * di tempat yang justru tak punya sinyal untuk memintanya.
 *
 * <h2>Idnya datang dari KLIEN (pola J8), dan itu inti fiturnya</h2>
 * Tanpa itu, sales yang baru mendaftarkan kedai harus MENUNGGU sinyal sebelum bisa
 * check-in ke sana: dokumen kunjungan menunjuk sebuah id, dan id yang lahir di server belum
 * ada di perangkat. Dengan id dari klien, baris optimistic berbagi id dengan versi
 * servernya — jawaban `/sync/pull` menimpanya, tak ada yang perlu ditautkan.
 *
 * <h2>Dua hal yang TIDAK dijaga di sini, dengan sengaja</h2>
 * <ul>
 *   <li><b>Trip berjalan tidak diwajibkan.</b> `POST /outlets` tak menuntutnya, dan sales
 *       boleh menemukan kedai baru saat tripnya belum berangkat. Yang MENGATAKAN akibatnya
 *       ("belum masuk rencana kunjungan mana pun") adalah layar — bukan penolakan dari
 *       sini, yang hanya membuat toko yang benar-benar ada tidak tercatat sama sekali.</li>
 *   <li><b>Duplikat nama/alamat tidak diperiksa.</b> Dua kedai bernama "Toko Berkah" di
 *       kabupaten yang sama adalah keadaan yang lazim, dan pagar yang menebak akan menolak
 *       pendaftaran yang benar di tempat yang paling sulit memperbaikinya.</li>
 * </ul>
 */

/**
 * Rakitan yang sama dengan mutasi lapangan lain — pendaftaran outlet tak menuntut port
 * baru. `trip` dipakai hanya untuk MENGISI `tripId` bila kebetulan ada trip berjalan;
 * ketiadaannya bukan galat.
 */
export type CreateOutletDeps = RecordExpenseDeps;

export interface CreateOutletInput {
  name: string;
  address: string;
  city: string;
  provinceId: string;
  /** Nama provinsi — TIDAK dikirim ke server, hanya untuk baris lokal supaya alamatnya terbaca. */
  provinceName?: string | null;
  /** Usulan golongan harga; kosong berarti seluruh produk memakai harga dasar. */
  priceCodeId?: string | null;
  contactPerson?: string | null;
  contactPhone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  id: "Outlet",
  name: "Nama toko",
  address: "Alamat",
  city: "Kota/kabupaten",
  provinceId: "Provinsi",
  priceCodeId: "Golongan harga",
  contactPerson: "Nama kontak",
  contactPhone: "Nomor telepon",
  latitude: "Titik lokasi",
  longitude: "Titik lokasi",
  tripId: "Trip berjalan",
};

export function createOutlet(deps: CreateOutletDeps, input: CreateOutletInput): Outlet {
  const { outbox, cache, trip, clock, id } = deps;

  const outletId = id.uuid();
  const current = trip.current();

  const payload = {
    id: outletId,
    /*
     * Hanya trip yang BENAR-BENAR berjalan yang disertakan. Trip `PLANNED` belum berangkat,
     * dan server memang mengabaikannya — mengirimkannya berarti menjanjikan penyisipan ke
     * rencana kunjungan yang tak akan terjadi, sementara baris lokal di bawah sudah
     * terlanjur memajangnya.
     */
    tripId: current?.status === "IN_PROGRESS" ? current.id : null,
    name: input.name.trim(),
    address: input.address.trim(),
    city: input.city.trim(),
    provinceId: input.provinceId,
    priceCodeId: input.priceCodeId || null,
    contactPerson: input.contactPerson?.trim() || null,
    contactPhone: input.contactPhone?.trim() || null,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
  };

  const parsed = createOutletPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data outlet tidak sah."),
    );
  }

  enqueueMutation(
    { outbox, clock, id },
    {
      entity: "OUTLET",
      endpoint: "/api/outlets",
      method: "POST",
      payload: parsed.data,
    },
  );

  /*
   * Baris optimistic — `ACTIVE` sejak menit ini, sama dengan yang akan ditetapkan server.
   * Menandainya sebagai keadaan lain hanya melahirkan status yang tak pernah ada di kantor.
   *
   * `code` sengaja KOSONG: kode outlet ditetapkan owner belakangan, dan mengarangnya di
   * perangkat berarti nomor yang dibacakan ke pemilik toko tidak cocok dengan apa pun.
   */
  const outlet: Outlet = {
    id: outletId,
    name: parsed.data.name,
    address: parsed.data.address,
    city: parsed.data.city,
    provinceId: parsed.data.provinceId,
    provinceName: input.provinceName ?? undefined,
    priceCodeId: parsed.data.priceCodeId ?? undefined,
    contactPerson: parsed.data.contactPerson ?? undefined,
    contactPhone: parsed.data.contactPhone ?? undefined,
    latitude: parsed.data.latitude ?? undefined,
    longitude: parsed.data.longitude ?? undefined,
    status: "ACTIVE",
  };
  // Stempel waktunya dari `ClockPort`, bukan `Date.now()` di adapter: umur baris inilah
  // yang dipakai penyapu, dan waktu yang datang dari dua sumber berbeda menyimpang di test.
  cache.insertPendingOutlet(outlet, clock.now().toISOString());

  return outlet;
}
