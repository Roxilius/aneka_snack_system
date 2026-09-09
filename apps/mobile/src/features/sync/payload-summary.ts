import { collectPhotoValues, photoKindOf, type OutboxEntity } from "@anekasnack/contracts";
import { formatCurrency, formatNumber } from "@anekasnack/format";
import type { StockCondition } from "@anekasnack/types";
import type { OutboxEntry } from "@/src/core/types";
import { labelKategoriBiaya } from "@/src/shared/lib/expense-category";
import { PRODUK_TANPA_NAMA } from "@/src/shared/lib/product-label";
import { LABEL_KONDISI } from "@/src/shared/lib/stock-condition";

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

  const inti = summarizeBody(entry, isi, namaProduk);
  const foto = summarizePendingPhotos(entry, isi);
  if (!inti) return foto;
  return foto ? `${inti} · ${foto}` : inti;
}

/**
 * Berapa foto entri ini yang masih berupa berkas di perangkat (D10/J5).
 *
 * Ada karena entri berfoto punya DUA sebab bisa tertahan, dan keduanya terbaca sama di
 * layar: dokumennya belum terkirim, atau fotonya belum terunggah. Sales yang melihat
 * "menunggu terkirim" pada entri yang sebenarnya sedang menunggu unggahan besar akan
 * menyangka antreannya macet — padahal justru sedang bekerja.
 *
 * Yang dihitung hanya URI LOKAL: begitu sebuah foto terunggah, payload-nya menyimpan URL
 * dan angka ini turun sendiri, sampai keterangannya hilang.
 */
function summarizePendingPhotos(entry: OutboxEntry, isi: Record<string, unknown>): string | null {
  const entity = entry.entity as OutboxEntity;
  if (!photoKindOf(entity)) return null;
  const pending = collectPhotoValues(entity, isi).filter((value) => value.startsWith("file://"));
  return pending.length === 0 ? null : `${formatNumber(pending.length)} foto menunggu unggah`;
}

function summarizeBody(
  entry: OutboxEntry,
  isi: Record<string, unknown>,
  namaProduk: (productId: string) => string,
): string | null {
  switch (entry.entity) {
    case "EXPENSE": {
      const kategori = teks(isi.category);
      const label = kategori ? labelKategoriBiaya(kategori) : "Biaya";
      const nominal = angka(isi.amount);
      return nominal === null ? label : `${label} ${formatCurrency(nominal)}`;
    }

    case "RECEIPT": {
      /*
       * Bahasa orang yang MENCATATNYA: "Rp 250.000 · 2 tagihan". Label entitas saja tak cukup
       * begitu ada dua pembayaran dalam satu hari — keduanya berbunyi "Pembayaran", dan yang
       * salah cuma satu.
       *
       * Nominalnya dijumlah dari tunai + transfer, bukan dibaca dari satu field: payload
       * memang tak membawa totalnya (server yang menjumlahkannya), dan angka yang dipajang
       * setengahnya justru pada kuitansi campuran adalah angka yang salah.
       */
      const cash = angka(isi.cashAmount) ?? 0;
      const transfer = angka(isi.transferAmount) ?? 0;
      const total = cash + transfer;
      const invoiceCount = daftar(isi.selectedInvoiceIds).length;
      if (total <= 0 && invoiceCount === 0) return null;
      const amountLabel = total > 0 ? formatCurrency(total) : "Pembayaran";
      return invoiceCount > 0
        ? `${amountLabel} · ${formatNumber(invoiceCount)} tagihan`
        : amountLabel;
    }

    case "CHECKOUT": {
      /*
       * Dua bentuk yang berbeda JAUH artinya bagi sales, dan label entitas ("Penutupan
       * kunjungan") tak membedakan keduanya: checkout polos hanya menutup kunjungan,
       * sedangkan yang ber-FOC MENGELUARKAN barang dari van. Membatalkan yang kedua
       * mengembalikan barangnya; membatalkan yang pertama tidak mengembalikan apa pun.
       */
      const foc = objek(isi.foc);
      if (!foc) return "Tutup kunjungan";
      const barang = ringkasBarang(foc.items, namaProduk);
      return barang ? `Tutup kunjungan · ${barang} gratis` : "Tutup kunjungan";
    }

    case "SWAP": {
      /*
       * KONDISI ikut disebut, dan itu yang membedakannya dari ringkasan barang lain: dua
       * penukaran dalam satu kunjungan bisa menyangkut produk yang SAMA — 2 rusak dan 1
       * mendekati kedaluwarsa — dan label yang cuma menyebut nama produk membuat keduanya
       * terbaca identik, padahal yang salah cuma satu.
       *
       * Disebut sekali di ujung, dari baris PERTAMA, bukan per baris: penukaran yang lazim
       * seragam kondisinya, dan mengulang labelnya di setiap produk membuat ringkasan satu
       * baris berhenti muat di layar.
       */
      const barang = ringkasBarang(isi.items, namaProduk);
      if (!barang) return null;
      const kondisi = teks(objek(daftar(isi.items)[0])?.returnedCondition);
      const label = kondisi ? LABEL_KONDISI[kondisi as StockCondition] : null;
      return label ? `Tukar ${barang} · ${label}` : `Tukar ${barang}`;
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

    /*
     * Nama toko + kotanya. Tanpa cabang ini entri hanya berlabel "Outlet baru" — dan dua
     * pendaftaran dalam satu hari jadi tak terbedakan, persis kelas cacat yang jadi alasan
     * peringkas ini ada.
     */
    case "OUTLET": {
      const nama = teks(isi.name);
      const kota = teks(isi.city);
      if (!nama) return kota || null;
      return kota ? `${nama} · ${kota}` : nama;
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
