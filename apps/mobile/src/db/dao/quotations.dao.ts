import { and, eq } from "drizzle-orm";
import type { Quotation } from "@anekasnack/types";
import { db } from "../client";
import { quotations } from "../schema/quotations";
import {
  pendingQuotationIds,
  quotationsToDomain,
  quotationToRow,
} from "../mappers/quotations.mapper";

/**
 * DAO cache stock in slip (§8.1) — sumber menu Balance stock.
 *
 * <b>Yang MENU baca hanya slip yang belum di-balance.</b> Menu itu menanyakan "apa yang masih
 * tertinggal di toko ini", dan slip yang sudah ditutup tidak menjawabnya — penyaringannya
 * `WHERE is_returned = false` di `openQuery()`.
 *
 * <b>Slip yang sudah ditutup tetap TINGGAL di tabel, hanya ditandai.</b> Sempat dibuang, dan
 * yang ikut hilang bersamanya adalah RIWAYATNYA: layar riwayat kunjungan menyebut slip yang
 * ditutup sebuah balance, dan slip konsinyasi lazimnya lahir di trip SEBELUMNYA — sekali
 * barisnya dibuang, tak ada penyegaran yang membawanya kembali (`replaceOpenForOutlet` pun
 * hanya diisi slip terbuka), sehingga riwayat cuma bisa menulis "balance atas slip yang tidak
 * diketahui".
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */
export const quotationsDao = {
  /** Query slip terbuka yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  openQuery() {
    return db.select().from(quotations).where(eq(quotations.isReturned, false));
  },

  toDomain: quotationsToDomain,

  /** Id slip yang belum tersinkron, dari kumpulan baris yang SAMA. */
  toPendingIds: pendingQuotationIds,

  /**
   * Slip yang lahir dari sebuah kunjungan; `null` bila kunjungan itu belum menjual apa pun.
   *
   * <b>Dipakai pembayaran WALK-IN</b> untuk menemukan tagihan penjualan ITU lewat rantai
   * `activity → slip → tagihan`. Tagihan walk-in ber-`outlet_id` NULL, jadi tanpa rantai ini
   * dua penjualan van yang terbuka bersamaan tak bisa dibedakan sama sekali — dan uang yang
   * diterima untuk yang satu akan menutup yang lain.
   *
   * Yang TERLAMA dikembalikan bila ternyata ada lebih dari satu. Kunjungan lazimnya
   * menerbitkan satu slip, tetapi tak ada yang melarang dua; memilih yang terlama membuat
   * jawabannya tetap sama dari panggilan ke panggilan, bukan bergantung urutan baris.
   */
  findByActivity(activityId: string): Quotation[] {
    return quotationsToDomain(
      db.select().from(quotations).where(eq(quotations.activityId, activityId)).all(),
    ).sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  },

  /**
   * Ganti daftar slip terbuka SATU outlet dengan jawaban server.
   *
   * Baris yang belum tersinkron TIDAK ikut dibuang: slip yang baru dicatat di daerah tanpa
   * sinyal akan lenyap dari layar bila sinyal sempat kembali sekejap sebelum antreannya
   * terkirim — dan menu Balance stock berikutnya akan mengaku tak ada titipan apa pun.
   */
  replaceOpenForOutlet(outletId: string, items: Quotation[]): void {
    /*
     * Yang dibuang HANYA slip yang masih TERBUKA (25 Agu 2026). Sebelumnya seluruh slip
     * outlet ini dibuang, dan itu bug yang terlihat di layar lain: jawaban server di sini
     * berisi slip terbuka saja (`?isReturned=false`), jadi slip yang sudah DITUTUP — yang
     * baru saja dibawa `/sync/pull` — ikut terhapus dan tak pernah kembali.
     *
     * Yang hilang bersamanya adalah angka: riwayat balance membaca qty & harga dari slip yang
     * ditutupnya untuk menghitung berapa yang LAKU. Tanpa slipnya, layar hanya bisa memajang
     * jumlah yang kembali dan diam soal yang terjual — tepat pada dokumen yang menerbitkan
     * tagihannya.
     */
    db
      .delete(quotations)
      .where(
        and(
          eq(quotations.outletId, outletId),
          eq(quotations.synced, true),
          eq(quotations.isReturned, false),
        ),
      )
      .run();
    for (const quotation of items) {
      // Buang-lalu-sisipkan per id: baris optimistic BERBAGI id dengan versi servernya
      // (id-nya memang dibuat perangkat), jadi tanpa ini penyisipan menabrak primary key.
      db.delete(quotations).where(eq(quotations.id, quotation.id)).run();
      db.insert(quotations).values(quotationToRow(quotation)).run();
    }
  },

  /**
   * Ganti SELURUH slip satu outlet dengan jawaban server — termasuk yang sudah diretur.
   *
   * <b>Bedanya dengan {@link replaceOpenForOutlet}</b>, yang tetap ada dan tetap dipakai: yang
   * itu menjawab "apa yang masih tertinggal di outlet ini" untuk menu Balance stock; yang ini
   * menjawab "slip apa saja yang pernah diserahkan ke outlet ini" untuk menu Tukar barang —
   * dan di sana slip yang SUDAH ditutup justru bentuk yang paling lazim, sebab barang yang
   * bisa ditukar adalah barang yang sudah tertagih.
   *
   * Baris `synced = false` TIDAK dibuang: slip yang dicatat di daerah tanpa sinyal akan lenyap
   * dari layar bila sinyal sempat kembali sekejap sebelum antreannya terkirim.
   */
  replaceAllForOutlet(outletId: string, items: Quotation[]): void {
    db
      .delete(quotations)
      .where(and(eq(quotations.outletId, outletId), eq(quotations.synced, true)))
      .run();
    for (const quotation of items) {
      // Buang-lalu-sisipkan per id — alasan yang sama dengan `replaceOpenForOutlet`.
      db.delete(quotations).where(eq(quotations.id, quotation.id)).run();
      db.insert(quotations).values(quotationToRow(quotation)).run();
    }
  },

  /**
   * Ganti potret slip dengan muatan `/sync/pull` — SELURUH slip trip berjalan, termasuk yang
   * sudah diretur (§15.1, 23 Agu 2026).
   *
   * <b>Bedanya dengan {@link replaceOpenForOutlet}</b>, yang tetap ada dan tetap dipakai:
   * yang itu menjawab "apa yang masih tertinggal di outlet INI" dan diminta per outlet saat
   * layar kunjungan dibuka; yang ini menjawab "apa yang terjadi di trip ini" dan datang
   * sekali per sinkron. Keduanya menulis tabel yang sama, jadi urutannya penting — yang
   * belakangan menimpa, dan keduanya sama-sama menyisihkan baris yang belum tersinkron.
   *
   * Baris `synced = false` TIDAK dibuang: slip yang dicatat di daerah tanpa sinyal akan
   * lenyap dari layar bila sinkron sempat jalan sekejap sebelum antreannya terkirim.
   */
  replaceFromSync(items: Quotation[]): void {
    db.delete(quotations).where(eq(quotations.synced, true)).run();
    for (const quotation of items) {
      db.delete(quotations).where(eq(quotations.id, quotation.id)).run();
      db.insert(quotations).values(quotationToRow(quotation)).run();
    }
  },

  /** Slip yang lahir dari layar Stock in slip — ditandai belum tersinkron. */
  insertPending(quotation: Quotation): void {
    db.delete(quotations).where(eq(quotations.id, quotation.id)).run();
    db.insert(quotations).values(quotationToRow(quotation, false)).run();
  },

  /**
   * Tandai slip sudah di-balance — OPTIMISTIC, saat balance masuk antrean.
   *
   * Dipanggil sekarang, bukan menunggu server: menu Balance stock membaca `openQuery()`
   * untuk memutuskan apakah ia muncul, jadi slip yang belum ditandai akan menawarkan sales
   * menghitung ulang rak yang barusan selesai dihitungnya — dan hitungan kedua mengantre
   * sebagai dokumen kedua.
   *
   * `status` ikut naik ke `SUCCESS` mengikuti apa yang akan dikatakan server: slip
   * konsinyasi berhenti `PENDING` begitu balance-nya diterima, dan membiarkannya `PENDING`
   * di perangkat membuat riwayat memajang slip yang tampak masih menunggu padahal sudah
   * ditutup sales sendiri.
   *
   * <b>Bukan {@link removeBalanced}.</b> Yang ini menutup slip yang PERNAH ada di server;
   * yang itu membuang slip yang tak pernah sampai ke sana.
   */
  markReturned(quotationId: string): void {
    /*
     * HANYA `is_returned` yang disentuh -- `status` sengaja dibiarkan apa adanya, walau
     * server menyetelnya `SUCCESS`. Sebabnya pembatalan: `PENDING` (konsinyasi) dan
     * `SUCCESS` (direct sale) adalah SIFAT slip itu sendiri, dan menimpanya dengan `SUCCESS`
     * membuang satu-satunya keterangan yang membedakan keduanya. Membatalkan entri balance
     * lalu memulihkan status akan menuntut tebakan, dan tebakan yang salah mengubah slip
     * konsinyasi menjadi penjualan yang mengaku sudah ditagih.
     *
     * Perselisihan dengan server hanya sampai penyegaran berikutnya, dan tak ada layar yang
     * membaca `status` untuk memutuskan slip sudah diretur atau belum -- yang menjawab itu
     * `is_returned`, di sini maupun di `openQuery()`.
     */
    db.update(quotations).set({ isReturned: true }).where(eq(quotations.id, quotationId)).run();
  },

  /**
   * Batalkan penandaan di atas -- dipakai HANYA saat entri antrean balance dibatalkan.
   *
   * Bisa sesederhana ini justru karena `markReturned` tidak menyentuh `status`: tak ada
   * nilai yang perlu ditebak untuk dipulihkan.
   *
   * TIDAK disaring `synced`, dan itu disengaja. Yang belum terkirim adalah entri BALANCE-nya,
   * bukan slipnya -- slip yang di-balance justru lazimnya slip dari server, dibuat pada
   * kunjungan sebelumnya lalu ditarik lewat penyegaran. Menyaring `synced = false` di sini
   * akan menolak memulihkan tepat pada kasus yang paling sering terjadi, dan slip yang
   * balance-nya sudah dibatalkan tak akan pernah ditawarkan lagi oleh menu Balance stock.
   */
  unmarkReturned(quotationId: string): void {
    db.update(quotations).set({ isReturned: false }).where(eq(quotations.id, quotationId)).run();
  },

  /**
   * Buang barisnya sama sekali — dipakai saat entri antrean DIBATALKAN
   * (`core/usecases/cancel-mutation.ts`), bukan saat slipnya di-balance.
   *
   * Menghapus memang benar di jalur itu dan hanya di jalur itu: slipnya lahir di perangkat,
   * belum pernah sampai ke server, dan pembatalannya berarti ia tak akan pernah ada. Tidak
   * ada riwayat yang bisa hilang sebab tak ada dokumen yang pernah terbit.
   *
   * Namanya peninggalan jalur balance yang dulu memakainya — lihat {@link markReturned}
   * untuk yang menutup slip, dan JANGAN tukar keduanya: menghapus slip yang sudah terkirim
   * membuang satu-satunya salinan lokal dokumen yang riwayat kunjungan tunjuk.
   */
  removeBalanced(quotationId: string): void {
    db.delete(quotations).where(eq(quotations.id, quotationId)).run();
  },

  /**
   * Query slip milik SATU kunjungan — belum dieksekusi, untuk `useLiveQuery`.
   *
   * <b>Kenapa per KUNJUNGAN, bukan per outlet.</b> `openQuery()` menjawab "apa yang masih
   * tertinggal di toko ini SEKARANG" — pertanyaan yang benar untuk menu Balance stock, tetapi
   * salah untuk membuka kembali langkah sebuah kunjungan LAMA. Slip kunjungan kemarin sudah
   * ditandai diretur, sehingga `openQuery()` tak lagi memuatnya; sementara slip yang muncul
   * di sana bisa jadi milik kunjungan yang sama sekali lain.
   *
   * Tanpa pembacaan per-kunjungan, membuka riwayat sebuah kunjungan akan memajang dokumen
   * outlet yang berlaku HARI INI seolah-olah itu dokumen kunjungan tersebut — kesalahan yang
   * tak terlihat sebagai kesalahan, sebab angkanya tetap masuk akal.
   *
   * Pemanggilnya WAJIB melewatkan `deps: [activityId]` ke `useLiveQuery`; tanpa itu langganan
   * menempel pada kunjungan yang dibuka PERTAMA. Aturan yang sama dengan
   * `stockBalancesDao.balancesQuery`, dan sebabnya sudah pernah lolos ke perangkat.
   */
  /**
   * Query SELURUH slip di perangkat — belum dieksekusi, untuk `useLiveQuery`.
   *
   * Dibutuhkan pembacaan per-kunjungan: balance sebuah kunjungan menutup slip yang lahir di
   * kunjungan LAIN, kerap dari trip berbeda, dan slip itu sudah ditandai diretur sehingga
   * `openQuery()` tak memuatnya. Menyaring lebih dulu di sini berarti membuang justru baris
   * yang dicari.
   *
   * Tabelnya kecil dan berumur pendek — `replaceOpenForOutlet` hanya mengisinya dengan slip
   * terbuka per outlet — jadi memindainya seluruhnya tak menuntut apa pun.
   */
  allQuery() {
    return db.select().from(quotations);
  },

  byActivityQuery(activityId: string) {
    return db.select().from(quotations).where(eq(quotations.activityId, activityId));
  },

  find(id: string): Quotation | null {
    return (
      quotationsToDomain(db.select().from(quotations).where(eq(quotations.id, id)).all())[0] ??
      null
    );
  },
};
