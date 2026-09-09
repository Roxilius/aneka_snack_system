import type { Quotation, Receipt, Swap } from "@anekasnack/types";
import type { OutboxEntry } from "@/src/core/types";

/**
 * Dokumen milik SATU kunjungan — dirakit dari baris yang sudah dibaca, tanpa menyentuh DB.
 *
 * <b>Kenapa perakit terpisah, bukan hook.</b> Tiga fitur membutuhkannya (layar kunjungan,
 * balance stock, stock in slip) dan `features/*` dilarang saling impor. `shared/` pun bukan
 * rumahnya: ia lapisan terbawah dan tak boleh mengenal `db/`. Yang tersisa adalah `db/`
 * sendiri — boleh diimpor ketiganya — asalkan isinya MURNI: fungsi ini menerima baris yang
 * sudah dilanggan pemanggilnya, jadi tiap fitur cukup menulis hook tipis di atasnya.
 *
 * <b>Kenapa per KUNJUNGAN, bukan per outlet.</b> Ini inti persoalannya. Balance yang
 * dikerjakan pada kunjungan C menutup slip yang lahir di kunjungan A — kerap dari trip
 * berbeda — sementara outletnya hari ini mungkin sudah memegang slip ketiga. Membaca
 * "slip terbuka outlet ini" untuk menampilkan kembali kunjungan C akan memajang dokumen yang
 * berlaku HARI INI seolah-olah dokumen kunjungan itu: kesalahan yang tak terlihat sebagai
 * kesalahan, sebab angkanya tetap masuk akal.
 */

/** Hitungan balance yang dikirim pada sebuah kunjungan, apa adanya dari payloadnya. */
export interface BalanceKunjungan {
  /** Kunjungan pemiliknya — dipakai mencocokkan dokumen dari cache server. */
  activityId?: string;
  /** Id slip yang ditutupnya, sebelum slipnya sendiri ditemukan. */
  quotationIdRujukan?: string | null;
  returnItems: { productId: string; qtyGood: number; qtyObbf: number; qtySpoiled: number }[];
  notes: string | null;
  /**
   * Slip yang DITUTUPNYA — bisa lahir di kunjungan dan trip yang sama sekali lain.
   *
   * `null` bila slipnya tak ada di perangkat ini. Layar wajib mengaku tidak tahu alih-alih
   * menghitung "laku" tanpa sisi pembandingnya: angka penagihan yang ditebak lebih buruk
   * daripada angka yang absen.
   */
  slipYangDitutup: Quotation | null;
  belumTerkirim: boolean;
  macet: boolean;
}

export interface DokumenKunjungan {
  /** Slip yang LAHIR di kunjungan ini; `null` bila kunjungan itu tak menyerahkan apa pun. */
  slipDibuat: Quotation | null;
  /** Balance yang DIKERJAKAN di kunjungan ini; `null` bila tak ada. */
  balance: BalanceKunjungan | null;
  /**
   * Kuitansi yang DITERIMA di kunjungan ini — bisa lebih dari satu.
   *
   * Jamak, berbeda dari slip & balance yang tunggal, dan itu bentuk yang benar: outlet boleh
   * membayar dua kali dalam satu kunjungan (tunai dulu, lalu transfer menyusul setelah
   * menelepon kantornya). Melipatnya jadi satu akan menghilangkan salah satu kuitansi yang
   * kertasnya sudah dipegang pemilik toko.
   */
  payments: VisitPayment[];
  /**
   * Penukaran yang DICATAT di kunjungan ini — bisa lebih dari satu.
   *
   * Jamak dengan alasan yang sama seperti kuitansi: satu kunjungan boleh menukar barang dari
   * DUA slip yang berbeda, dan setiap swap menunjuk tepat satu slip. Melipatnya jadi satu
   * akan menghilangkan salah satu penukaran yang barangnya sudah berpindah tangan.
   */
  swaps: VisitSwap[];
  /**
   * Outlet ini punya SLIP yang barangnya bisa ditukar — penentu munculnya langkah Swap.
   *
   * <b>Ia pertanyaan tentang OUTLET, bukan tentang kunjungan ini</b>, dan karena itu duduk di
   * sini alih-alih dihitung ulang di enam layar: swap menunjuk sebuah `quotationId`, jadi
   * outlet yang belum pernah menerima satu pun slip tak punya apa pun untuk ditukar — dan pil
   * yang mengantar ke layar "tidak ada slip" adalah pil yang mengantar ke jalan buntu.
   *
   * <b>Slip yang SUDAH ditutup ikut menghitung</b>, dan itu bagian yang mudah terbalik:
   * justru itu bentuk yang paling lazim, sebab barang yang bisa ditukar adalah barang yang
   * sudah TERTAGIH — dan yang tertagih adalah yang perhitungannya sudah selesai.
   *
   * `false` bila pemanggilnya tak menyebut outlet (mis. rantai walk-in, yang memang tak punya
   * langkah Swap sama sekali).
   */
  adaSlipUntukSwap: boolean;
}

/** Satu kuitansi kunjungan, beserta keadaan antreannya. */
export interface VisitPayment {
  receipt: Receipt;
  /** Entrinya masih mengantre — kertasnya sudah di tangan toko, catatannya belum di kantor. */
  pending: boolean;
  /** Entrinya `needs_review`: tak akan bergerak sendiri, dan sales harus menyentuhnya. */
  stuck: boolean;
}

/** Satu penukaran kunjungan, beserta keadaan antreannya. */
export interface VisitSwap {
  swap: Swap;
  /** Entrinya masih mengantre — barangnya sudah ditukar, catatannya belum di kantor. */
  pending: boolean;
  /** Entrinya `needs_review`: tak akan bergerak sendiri, dan sales harus menyentuhnya. */
  stuck: boolean;
}

export function rakitDokumenKunjungan(
  activityId: string,
  quotations: Quotation[],
  outbox: OutboxEntry[],
  /**
   * Dokumen balance yang sudah DIAKUI SERVER, dari cache `/sync/pull`.
   *
   * Didahulukan atas payload outbox, dan itu bukan selera: yang dari server adalah dokumen
   * sebagaimana kantor mengetahuinya, sedangkan payload outbox adalah apa yang MINTA dicatat.
   * Keduanya sama persis pada jalur normal — dan berbeda tepat ketika perbedaan itu penting:
   * entri yang ditolak lalu dicatat ulang, atau kunjungan yang dokumennya dikerjakan dari
   * perangkat lain.
   *
   * Dibiarkan kosong oleh pemanggil yang memang tak punya aksesnya; hasilnya jatuh kembali
   * ke outbox, persis perilaku sebelum cache ini ada.
   */
  tersinkron: BalanceKunjungan[] = [],
  /**
   * Kuitansi dari cache — yang lahir di perangkat MAUPUN yang datang dari server; keduanya
   * hidup di tabel yang sama dan berbagi id (J8).
   *
   * Keadaan antreannya TIDAK dibaca dari barisnya melainkan dari outbox, dan itu disengaja:
   * tabel kuitansi menjawab "dokumen ini isinya apa", antrean menjawab "sudah sampai atau
   * belum". Menyimpulkan yang kedua dari yang pertama akan menandai kuitansi yang dicatat di
   * perangkat LAIN sebagai belum terkirim.
   */
  receipts: Receipt[] = [],
  /**
   * Penukaran dari cache — yang lahir di perangkat MAUPUN yang datang dari server; keduanya
   * hidup di tabel yang sama dan berbagi id (J8). Keadaan antreannya dibaca dari outbox,
   * alasan yang sama dengan kuitansi di atas.
   */
  swapDocs: Swap[] = [],
  /**
   * Outlet pemilik kunjungan ini — dipakai HANYA untuk `adaSlipUntukSwap`.
   *
   * Parameter TERAKHIR dan opsional supaya pemanggil lama tak perlu berubah; `null` menjawab
   * `false`, yang memang benar untuk rantai walk-in.
   */
  outletId: string | null = null,
): DokumenKunjungan {
  /*
   * Bila satu kunjungan punya lebih dari satu slip — mustahil menurut J10, tetapi cache bisa
   * memuat keadaan lama — yang diambil TERAKHIR. Yang paling baru adalah yang paling mungkin
   * masih berlaku.
   */
  const slipDibuat = quotations.filter((row) => row.activityId === activityId).at(-1) ?? null;

  /*
   * Kuitansi kunjungan ini, urut waktu terima — urutan yang sama dengan urutan penyerahan
   * uangnya, dan itu satu-satunya urutan yang bisa dicocokkan sales dengan ingatannya.
   */
  const payments: VisitPayment[] = receipts
    .filter((receipt) => receipt.activityId === activityId)
    .sort((a, b) => (a.receivedAt ?? "").localeCompare(b.receivedAt ?? ""))
    .map((receipt) => {
      const entry = outbox.find(
        (row) => row.entity === "RECEIPT" && bacaTeks(row.payload, "id") === receipt.id,
      );
      return {
        receipt,
        /*
         * Entri yang TIDAK ADA berarti sudah terkirim dan dibersihkan dari antrean — bukan
         * "belum terkirim". Membalik kesimpulan itu akan menandai setiap kuitansi lama
         * sebagai menggantung, termasuk yang kertasnya sudah lama di tangan pemilik toko.
         */
        pending: entry != null && entry.status !== "synced",
        stuck: entry?.status === "needs_review",
      };
    });

  /*
   * Penukaran kunjungan ini, urut waktu pencatatan — urutan yang sama dengan urutan barang
   * berpindah tangan, satu-satunya urutan yang bisa dicocokkan sales dengan ingatannya.
   */
  const swaps: VisitSwap[] = swapDocs
    .filter((swap) => swap.activityId === activityId)
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""))
    .map((swap) => {
      const entry = outbox.find(
        (row) => row.entity === "SWAP" && bacaTeks(row.payload, "id") === swap.id,
      );
      return {
        swap,
        // Entri yang TIDAK ADA berarti sudah terkirim dan dibersihkan dari antrean — bukan
        // "belum terkirim"; aturan yang sama dengan kuitansi di atas.
        pending: entry != null && entry.status !== "synced",
        stuck: entry?.status === "needs_review",
      };
    });

  /*
   * Slip mana pun milik outlet ini — TERMASUK yang sudah ditutup, dan itu justru bentuk yang
   * paling lazim: barang yang bisa ditukar adalah barang yang sudah tertagih.
   */
  const adaSlipUntukSwap =
    outletId != null && quotations.some((row) => row.outletId === outletId);

  /*
   * Server dulu. Balance yang sudah diakui kantor tak lagi bergantung pada perangkat yang
   * mencatatnya — itulah seluruh alasan muatan sync ini ditambahkan.
   */
  const dariServer = tersinkron.find((doc) => doc.activityId === activityId);
  if (dariServer) {
    return {
      slipDibuat,
      payments,
      swaps,
      adaSlipUntukSwap,
      balance: {
        ...dariServer,
        slipYangDitutup: dariServer.slipYangDitutup
          ? dariServer.slipYangDitutup
          : (quotations.find((row) => row.id === dariServer.quotationIdRujukan) ?? null),
      },
    };
  }

  const entri = outbox.find(
    (row) => row.entity === "BALANCE_STOCK" && bacaTeks(row.payload, "activityId") === activityId,
  );
  if (!entri) return { slipDibuat, payments, swaps, adaSlipUntukSwap, balance: null };

  const payload = bacaPayload(entri.payload);
  const quotationId = typeof payload?.quotationId === "string" ? payload.quotationId : null;

  return {
    slipDibuat,
    payments,
    swaps,
    adaSlipUntukSwap,
    balance: {
      returnItems: bacaReturnItems(payload?.returnItems),
      notes: typeof payload?.notes === "string" ? payload.notes : null,
      slipYangDitutup: quotationId
        ? (quotations.find((row) => row.id === quotationId) ?? null)
        : null,
      belumTerkirim: entri.status !== "synced",
      macet: entri.status === "needs_review",
    },
  };
}

/**
 * Pembacaan payload di bawah ini SENGAJA tak pernah melempar.
 *
 * Entri yang payload-nya rusak justru yang paling mungkin ingin diperiksa pemiliknya, dan
 * pembaca yang ikut melempar menjatuhkan layar tepat pada entri yang jadi alasan layar itu
 * dibuka — aturan yang sama dengan peringkas payload di tab Sinkron.
 */
function bacaPayload(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function bacaTeks(raw: string, kunci: string): string | null {
  const nilai = bacaPayload(raw)?.[kunci];
  return typeof nilai === "string" ? nilai : null;
}

function bacaReturnItems(nilai: unknown): BalanceKunjungan["returnItems"] {
  if (!Array.isArray(nilai)) return [];
  return nilai.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const baris = item as Record<string, unknown>;
    if (typeof baris.productId !== "string") return [];
    const angka = (kunci: string) => (typeof baris[kunci] === "number" ? baris[kunci] : 0);
    return [
      {
        productId: baris.productId,
        qtyGood: angka("qtyGood"),
        qtyObbf: angka("qtyObbf"),
        qtySpoiled: angka("qtySpoiled"),
      },
    ];
  });
}
