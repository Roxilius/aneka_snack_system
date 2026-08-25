import type { Invoice } from "@anekasnack/types";
import { and, eq, notInArray } from "drizzle-orm";
import { db } from "../client";
import { invoices } from "../schema/invoices";
import { invoiceToRow, invoicesToDomain } from "../mappers/invoices.mapper";

/**
 * DAO cache invoice outstanding. `items` disimpan sebagai JSON string; terjemahannya
 * (termasuk pembacaan JSON yang defensif) ada di `mappers/invoices.mapper.ts`.
 *
 * KONTRAK: keluaran DAO adalah tipe DOMAIN (`Invoice`), bukan `InvoiceRow`. Versi
 * sebelumnya menyebar `...row` sehingga kolom device-local `synced` ikut terbawa ke
 * objek domain tanpa ada yang menyadarinya — persis yang dicegah lapisan mapper.
 */
export const invoicesDao = {
  /** Query invoice yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  invoicesQuery() {
    return db.select().from(invoices);
  },

  /** Row hasil `invoicesQuery()` → domain. Dipakai hook reaktif. */
  toDomain: invoicesToDomain,

  list(): Invoice[] {
    return invoicesToDomain(this.invoicesQuery().all());
  },

  upsertMany(items: Invoice[]): void {
    for (const invoice of items) {
      const row = invoiceToRow(invoice);
      db.insert(invoices).values(row).onConflictDoUpdate({ target: invoices.id, set: row }).run();
    }
  },

  /**
   * Potret `/sync/pull` — lihat alasan lengkapnya di `catalog.dao.replaceProducts`.
   *
   * Di sini pembuangan justru INTI persoalannya, bukan kerapian: potret hanya memuat
   * invoice yang masih BEREDAR, sehingga invoice yang sudah lunas menghilang dari
   * payload. Dengan upsert saja, tagihan yang sudah dibayar akan terus terpajang sebagai
   * beredar di perangkat sales — dan ia akan menagihnya lagi ke pelanggan yang sama.
   */
  replaceAll(items: Invoice[]): void {
    this.upsertMany(items);
    const ids = items.map((invoice) => invoice.id);
    db.delete(invoices)
      .where(and(eq(invoices.synced, true), ids.length ? notInArray(invoices.id, ids) : undefined))
      .run();
  },

  /**
   * Sisipkan invoice yang LAHIR DI PERANGKAT, sebelum server pernah melihatnya.
   *
   * <b>Kenapa ini ada</b> (22 Agu 2026). Tagihan tidak perlu menunggu jaringan: outlet
   * membayar di tempat, dan sales bisa seharian tanpa sinyal. Yang benar-benar mustahil
   * dibuat offline hanyalah NOMORnya — `doc_no` adalah deret berurut tanpa lompatan milik
   * server, dan dua perangkat yang offline bersamaan akan mencetak nomor yang sama.
   *
   * Karena itu barisnya lahir dengan `docNo` kosong dan `dueDate` null; layar WAJIB
   * memajangnya sebagai "belum bernomor" alih-alih mengarang nomor sementara — nomor
   * karangan akan dibacakan ke pelanggan lalu tidak cocok dengan apa pun di kantor.
   *
   * Id-nya id yang SAMA dengan yang dikirim ke server (J8), jadi jawaban server menimpanya
   * lewat `upsertMany`/`replaceAll` tanpa melahirkan baris kedua. Dan `replaceAll` sengaja
   * hanya membuang baris `synced = true`, sehingga invoice yang belum terkirim selamat dari
   * penyegaran yang kebetulan berjalan sebelum antreannya sempat naik.
   */
  insertPending(invoice: Invoice): void {
    db.delete(invoices).where(eq(invoices.id, invoice.id)).run();
    db.insert(invoices)
      .values({ ...invoiceToRow(invoice), synced: false })
      .run();
  },

  /**
   * Buang tagihan optimistic yang entri antreannya DIBATALKAN.
   *
   * Disaring `synced = false` -- di sini pagarnya memang tepat: yang dibuang adalah tagihan
   * yang belum pernah dilihat server. Tagihan yang SUDAH dikenal kantor tak boleh lenyap
   * dari perangkat lewat jalur ini; pembatalannya urusan pembukuan, bukan urusan antrean.
   */
  removePending(id: string): void {
    db.delete(invoices).where(and(eq(invoices.id, id), eq(invoices.synced, false))).run();
  },

  /**
   * Geser sisa tagihan sebesar alokasi sebuah kuitansi — OPTIMISTIC, saat kuitansi masuk
   * antrean.
   *
   * <b>Kenapa sekarang, bukan menunggu server.</b> Sales bisa seharian tanpa sinyal, dan
   * layar Pembayaran membaca tabel ini untuk menyusun daftar tagihan beredar. Tanpa geseran
   * ini, tagihan yang barusan dibayar tampil utuh di kunjungan berikutnya — dan yang terjadi
   * bukan sekadar angka yang meleset, melainkan sales yang menagihnya lagi ke toko yang sudah
   * membayar.
   *
   * <b>Statusnya ikut diturunkan dari angkanya</b>, aturan yang sama dengan server
   * (`applyPaymentStatus`): lunas → `PAID`, sebagian → `PARTIAL`, nol → `UNPAID`. Invoice
   * `VOID` tidak disentuh — menghitung ulang statusnya akan menghidupkannya kembali sebagai
   * tagihan yang harus ditagih.
   *
   * `arah` +1 untuk pembayaran, -1 untuk pembatalannya. Satu fungsi untuk keduanya, sebab
   * dua salinan aturan yang bergerak berlawanan akan menyimpang tepat pada pembayaran yang
   * PERSIS melunasi lalu dibatalkan — dan yang menyimpang di situ bukan angka melainkan
   * STATUS, yang justru dibaca layar untuk memutuskan tagihan itu masih boleh dipilih.
   */
  shiftPaid(lines: { invoiceId: string; allocatedAmount: number }[], arah: 1 | -1): void {
    for (const line of lines) {
      const row = db.select().from(invoices).where(eq(invoices.id, line.invoiceId)).all()[0];
      if (!row) continue;
      if (row.status === "VOID") continue;

      // Dijepit ke rentang yang sah: baris cache bisa saja sudah disegarkan server di antara
      // pencatatan dan pembatalan, dan angka minus di kolom uang jauh lebih buruk daripada
      // geseran yang tidak persis.
      const paid = Math.min(
        Math.max(row.paidAmount + arah * line.allocatedAmount, 0),
        row.totalAmount,
      );
      db.update(invoices)
        .set({
          paidAmount: paid,
          outstandingAmount: row.totalAmount - paid,
          status: paid <= 0 ? "UNPAID" : paid >= row.totalAmount ? "PAID" : "PARTIAL",
        })
        .where(eq(invoices.id, line.invoiceId))
        .run();
    }
  },

  count(): number {
    return this.invoicesQuery().all().length;
  },
};
