import type { Invoice } from "@anekasnack/types";

/**
 * Piutang per OUTLET menurut cache perangkat — dirakit dari baris yang sudah dibaca, tanpa
 * menyentuh DB.
 *
 * <b>Kenapa perakit terpisah, bukan hook.</b> Alasannya sama persis dengan
 * `rakitDokumenKunjungan`: dua fitur membutuhkannya — menu Pembayaran (`features/payment`,
 * daftar outlet yang menunggak) dan hub outlet (`features/activity`, kartu piutang sebelum
 * sales menemui pemiliknya) — dan `features/*` dilarang saling impor. `shared/` bukan
 * rumahnya (ia tak boleh mengenal `db/`), jadi yang tersisa adalah `db/` sendiri, asalkan
 * isinya MURNI. Tiap fitur menulis hook tipis di atasnya.
 *
 * <b>Dan itu bukan sekadar kerapian arsitektur.</b> Dua tempat yang memajang angka BERBEDA
 * untuk hal yang sama lebih buruk daripada satu tempat saja: sales yang membaca "Rp 1,2 jt"
 * di hub lalu "Rp 900 rb" di menu Pembayaran berhenti mempercayai keduanya, dan yang
 * dibacakan ke pemilik toko adalah angka yang kebetulan dibuka lebih dulu.
 *
 * <b>Dihitung dari `invoices`, BUKAN dari cache `receivables`.</b> Keduanya ada di perangkat
 * dan keduanya menjawab "berapa piutang outlet ini", tetapi hanya yang pertama IKUT BERGESER
 * saat sales mencatat pembayaran tanpa sinyal — `receivables` adalah agregat SERVER dan baru
 * berubah pada penyegaran berikutnya. Memakai agregat berarti layar tetap memajang tunggakan
 * outlet yang barusan melunasi di depan sales sendiri.
 */

/** Piutang satu outlet, tanpa nama: nama outlet diketahui pemanggilnya, tidak di sini. */
export interface PiutangOutlet {
  outletId: string;
  /** Jumlah tagihan BEREDAR menurut cache perangkat, bukan agregat `receivables`. */
  invoiceCount: number;
  outstandingAmount: number;
  /**
   * Jatuh tempo TERLAMA di antara tagihan yang ikut dicacah; `null` bila tak satu pun
   * punya jatuh tempo.
   *
   * `null` adalah keadaan yang SAH, bukan data yang hilang: tagihan tunai memang tanpa tempo
   * (lihat `Invoice.dueDate`), dan tagihan yang LAHIR di perangkat ini belum punya jatuh
   * tempo sampai server menghitungnya dari termin outlet. Layar wajib mengaku tidak tahu —
   * tanggal karangan pada baris penagihan akan dibacakan ke pemilik toko.
   */
  dueDateTerlama: string | null;
  /** `true` bila {@link PiutangOutlet.dueDateTerlama} sudah LEWAT menurut tanggal perangkat. */
  terlambat: boolean;
}

/**
 * Tanggal perangkat dalam bentuk `YYYY-MM-DD`, dari komponen LOKAL.
 *
 * Sengaja bukan `toISOString().slice(0, 10)`: di WIB itu memundurkan tanggal sehari sepanjang
 * pukul 00.00–07.00, jadi tagihan yang jatuh tempo HARI INI akan terbaca "lewat jatuh tempo"
 * pada sales yang membuka aplikasinya pagi-pagi — persis jam ia menyiapkan penagihan.
 *
 * Menerima `Date` alih-alih memanggil jam sendiri: sumbernya `ClockPort` di pemanggil, jadi
 * fungsi ini tetap deterministik.
 */
export function tanggalLokal(now: Date): string {
  const bulan = `${now.getMonth() + 1}`.padStart(2, "0");
  const hari = `${now.getDate()}`.padStart(2, "0");
  return `${now.getFullYear()}-${bulan}-${hari}`;
}

/**
 * Peta outletId → piutangnya. Outlet TANPA tagihan beredar tidak punya entri sama sekali —
 * bukan entri bernilai nol: pemanggilnya menghilangkan kartu/barisnya, dan entri nol hanya
 * memindahkan keputusan itu ke setiap pemanggil.
 *
 * `hariIni` dalam bentuk `YYYY-MM-DD` (lihat {@link tanggalLokal}); perbandingannya leksikal,
 * yang untuk bentuk itu identik dengan perbandingan kronologis dan tak menyeret satu pun
 * penafsiran zona.
 */
export function rakitPiutangOutlet(
  invoices: Invoice[],
  hariIni: string,
): Map<string, PiutangOutlet> {
  const perOutlet = new Map<string, PiutangOutlet>();

  for (const invoice of invoices) {
    const outstanding = invoice.outstandingAmount ?? 0;
    if (!invoice.outletId || outstanding <= 0) continue;
    /* Lunas & batal disaring dengan aturan yang SAMA dengan daftar tagihan yang ditawarkan
       layar pembayaran — kalau keduanya berselisih, kartu memajang tunggakan atas tagihan
       yang layar berikutnya tolak untuk dibayar. */
    if (invoice.status === "PAID" || invoice.status === "VOID") continue;

    const row = perOutlet.get(invoice.outletId) ?? {
      outletId: invoice.outletId,
      invoiceCount: 0,
      outstandingAmount: 0,
      dueDateTerlama: null,
      terlambat: false,
    };
    row.invoiceCount += 1;
    row.outstandingAmount += outstanding;

    const due = invoice.dueDate ?? null;
    // Yang TERLAMA = yang paling awal jatuh temponya; itulah yang paling lama menunggak,
    // dan itu yang dicari sales saat memutuskan siapa ditagih lebih dulu.
    if (due && (row.dueDateTerlama === null || due < row.dueDateTerlama)) row.dueDateTerlama = due;

    perOutlet.set(invoice.outletId, row);
  }

  for (const row of perOutlet.values()) {
    row.terlambat = row.dueDateTerlama !== null && row.dueDateTerlama < hariIni;
  }

  return perOutlet;
}
