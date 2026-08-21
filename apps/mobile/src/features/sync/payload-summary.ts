import { formatCurrency, formatNumber } from "@anekasnack/format";
import type { OutboxEntry } from "@/src/core/types";
import { labelKategoriBiaya } from "@/src/shared/lib/expense-category";
import { PRODUK_TANPA_NAMA } from "@/src/shared/lib/product-label";

/**
 * Ringkasan ISI satu entri antrean, dalam bahasa orang yang mencatatnya.
 *
 * Yang membaca tab Sinkron adalah sales, dan `POST /stock/titips` tidak memberitahunya
 * catatan MANA yang akan hilang bila ia menekan Batalkan. Label entitas saja pun tidak
 * cukup begitu ada dua penitipan dalam satu hari — keduanya berbunyi "Penitipan barang",
 * dan yang salah cuma satu.
 *
 * Tiga aturan yang membentuk berkas ini:
 *
 * 1. **Menyebut NAMA PRODUK.** Tak satu pun payload membawanya: `createTitipPayloadSchema`,
 *    `createTopupPayloadSchema`, dan `cargoPickupPayloadSchema` semuanya hanya mengirim
 *    `productId`, sebab nama produk memang bukan urusan server. Karena itu pencarinya
 *    diterima sebagai PARAMETER — katalog dilanggan SEKALI di layar lalu dioperkan ke tiap
 *    baris. Melanggannya di dalam peringkas berarti satu langganan `useLiveQuery` atas
 *    seluruh katalog untuk setiap entri antrean.
 * 2. **Tidak pernah melempar.** Entri yang payload-nya rusak justru yang PALING mungkin
 *    dibatalkan — ia satu-satunya yang tak bisa diperbaiki dengan cara lain. Peringkas yang
 *    ikut melempar akan menjatuhkan seluruh daftar tepat pada entri yang jadi alasan daftar
 *    itu dibuka. Setiap bacaan karena itu bertahan terhadap bentuk yang tak terduga, dan
 *    hasil akhirnya boleh `null`: layar jatuh kembali ke label entitas apa adanya.
 * 3. **Ringkas, bukan lengkap.** Tiga produk pertama lalu "+N lainnya" — daftar ini duduk
 *    di dalam baris antrean, bukan menggantikan layar asalnya.
 */

/** Paling banyak sekian produk disebut namanya; sisanya dihitung. */
const MAKS_PRODUK = 3;

export function ringkasPayload(
  entry: OutboxEntry,
  namaProduk: (productId: string) => string,
): string | null {
  const isi = bacaPayload(entry.payload);
  if (!isi) return null;

  switch (entry.entity) {
    case "EXPENSE": {
      const kategori = teks(isi.category);
      const label = kategori ? labelKategoriBiaya(kategori) : "Biaya";
      const nominal = angka(isi.amount);
      return nominal === null ? label : `${label} ${formatCurrency(nominal)}`;
    }

    case "TOPUP_REQUEST": {
      const barang = ringkasBarang(isi.items, namaProduk);
      // `destination` adalah USULAN loket; gudang yang menetapkan tujuan sebenarnya.
      const tujuan = teks(isi.destination);
      if (!barang) return tujuan ? `Usul kirim ke ${tujuan}` : null;
      return tujuan ? `${barang} · usul kirim ke ${tujuan}` : barang;
    }

    case "CARGO_PICKUP": {
      const barang = ringkasBarang(isi.receivedItems, namaProduk);
      return barang ? `${barang} diterima di loket` : null;
    }

    case "TITIP": {
      const barang = ringkasBarang(isi.items, namaProduk);
      const tempat = teks(objek(isi.titipPlace)?.name);
      if (!barang) return tempat ? `Dititipkan di ${tempat}` : null;
      return tempat ? `${barang} di ${tempat}` : barang;
    }

    case "TITIP_PICKUP": {
      /*
       * Satu-satunya entitas yang TIDAK bisa menyebut nama produk, dan sebabnya ada di
       * kontraknya: `titipPickupPayloadSchema` menunjuk baris lewat `titipItemId`, bukan
       * `productId` — satu produk boleh punya beberapa baris titip (dua kardus di dua
       * tempat), sehingga produk saja tidak cukup untuk tahu baris mana yang berkurang.
       * Menerjemahkannya menjadi nama menuntut pembacaan dokumen titipnya per entri, yaitu
       * persis pembacaan-di-dalam-baris yang berkas ini hindari. Jumlah baris dan pcs sudah
       * cukup untuk mengenali catatan mana yang dimaksud.
       */
      const items = daftar(isi.items);
      if (items.length === 0) return null;
      const pcs = items.reduce<number>((total, item) => total + (angka(objek(item)?.qty) ?? 0), 0);
      return `${formatNumber(items.length)} baris, ${formatNumber(pcs)} pcs diambil kembali`;
    }

    default:
      return null;
  }
}

/* ------------------------------------------------------------- pembacaan ---- */

/**
 * `payload` disimpan sebagai teks JSON. Yang rusak menghasilkan `null`, bukan lemparan —
 * lihat aturan 2 di atas.
 */
function bacaPayload(raw: string): Record<string, unknown> | null {
  try {
    return objek(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function ringkasBarang(items: unknown, namaProduk: (productId: string) => string): string | null {
  const baris = daftar(items);
  if (baris.length === 0) return null;

  const disebut = baris.slice(0, MAKS_PRODUK).map((item) => {
    const isi = objek(item);
    const id = teks(isi?.productId);
    const nama = id ? namaProduk(id) : PRODUK_TANPA_NAMA;
    const qty = angka(isi?.qty);
    return qty === null ? nama : `${nama} ${formatNumber(qty)} pcs`;
  });

  const sisa = baris.length - disebut.length;
  return sisa > 0 ? `${disebut.join(", ")}, +${formatNumber(sisa)} lainnya` : disebut.join(", ");
}

function daftar(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function objek(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function teks(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const bersih = value.trim();
  return bersih === "" ? null : bersih;
}

function angka(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
