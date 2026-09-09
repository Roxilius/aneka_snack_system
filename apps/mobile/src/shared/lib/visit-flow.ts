/**
 * Langkah-langkah kunjungan — SATU sumber untuk seluruh aplikasi.
 *
 * <b>Kenapa di `shared/lib`, bukan di salah satu fitur.</b> Yang membutuhkannya ada di empat
 * tempat: layar kunjungan (`features/activity`), balance stock, stock in slip, dan tab
 * Sinkron yang memajang kemajuan kunjungan. `features/*` dilarang saling impor (ditegakkan
 * lint), jadi menaruh urutannya di salah satu fitur berarti menyalinnya ke tiga fitur lain —
 * dan urutan yang disalin akan menyimpang persis ketika satu langkah disisipkan.
 *
 * <b>Rantai, bukan papan menu</b> (22 Agu 2026, keputusan pemilik proyek). Layar berikutnya
 * dibuka SENDIRI setelah satu langkah dikirim; sales tidak memilih pekerjaan, ia
 * meneruskannya. Bilah roadmap adalah satu-satunya jalan kembali.
 *
 * <b>Daftarnya DIHITUNG per kunjungan, bukan tetap</b> (23 Agu 2026). Langkah yang syaratnya
 * tak terpenuhi HILANG, bukan dipajang mati: outlet tanpa titipan sebelumnya memang tak punya
 * pekerjaan Balance stock, dan pil yang mengantar ke layar "tidak ada yang perlu dihitung"
 * adalah pil yang mengantar ke jalan buntu. Akibat yang diterima sadar: nomor langkah berbeda
 * antar-outlet, jadi yang dihafal sales adalah URUTANNYA, bukan nomornya.
 *
 * <b>Langkah RINGKASAN berdiri sendiri di roadmap.</b> Ia bukan state di dalam layar
 * isiannya, melainkan langkah dengan alamatnya sendiri — layar yang sama, ditandai `ringkas`
 * di URL. Itu yang membuat "kembali ke langkah sebelumnya" cukup satu mekanisme (ketuk pil),
 * tanpa pencegatan tombol kembali yang harus dipasang di tiap layar.
 *
 * Perannya ganda dan itu disengaja: SEBELUM dikirim ia pemeriksa terakhir, SESUDAH dikirim ia
 * tampilan dokumennya. Satu langkah melayani keduanya sebab yang dilihat sales memang sama —
 * daftar barang beserta angkanya; yang berubah hanya ada-tidaknya tombol kirim.
 *
 * <b>Mode RIWAYAT: roadmap memajang JEJAK, bukan rencana</b> (23 Agu 2026, keputusan pemilik
 * proyek). Kunjungan yang sudah ditutup tak menyisakan satu pun pekerjaan, jadi langkah yang
 * dipajangnya bukan lagi "apa yang berlaku hari ini" melainkan "apa yang benar-benar
 * ditinggalkannya". Kunjungan bertanda Toko tutup karena itu hanya punya SATU pil — check-in —
 * alih-alih enam pil yang lima di antaranya mengantar ke layar kosong. Dua penyaring dipisah
 * (`tampil` vs `hasDocument`) tepat karena keduanya menjawab pertanyaan yang berbeda itu.
 *
 * Langkah RINGKASAN tetap berdiri di mode ini, dan itu bukan kelalaian: ia langkah tersendiri
 * dengan alamatnya sendiri, bukan hiasan langkah isiannya. Yang membuatnya hilang adalah
 * ketiadaan dokumen — syarat yang sama dengan langkah utamanya, jadi keduanya selalu muncul
 * dan hilang bersama.
 */

export type VisitStepId =
  | "check-in"
  | "balance-stock"
  | "balance-summary"
  | "stock-in-slip"
  | "slip-summary"
  | "swap"
  | "swap-summary"
  | "payment"
  | "payment-summary"
  | "checkout";

/**
 * Rute layar.
 *
 * `null` dulu berarti "modulnya BELUM dibangun", dan sejak 29 Agu 2026 tak ada lagi langkah
 * yang memakainya — swap adalah yang terakhir. Bentuknya sengaja DIPERTAHANKAN: rantai
 * kunjungan masih akan bertambah (§7.4 pembatalan), dan langkah baru yang belum punya layar
 * lebih jujur berdiri sebagai pil bercoret daripada dihilangkan — "belum ada di aplikasi"
 * adalah jawaban tentang APLIKASINYA, bukan tentang kunjungannya.
 */
export type VisitStepRoute =
  | "/trip/activity/check-in"
  | "/trip/activity/balance"
  | "/trip/activity/slip"
  | "/trip/activity/swap"
  | "/trip/activity/payment"
  | "/trip/activity/checkout"
  | null;

export interface VisitStepDef {
  id: VisitStepId;
  /** Nama yang dipajang bilah roadmap dan tab Sinkron — satu ejaan untuk semuanya. */
  label: string;
  route: VisitStepRoute;
  /**
   * Langkah ringkasan berbagi RUTE dengan layar isiannya dan dibedakan penanda ini.
   *
   * Bukan rute tersendiri, dan itu menghemat lebih dari sekadar berkas: draf isian, katalog
   * produk, dan saldo van semuanya sudah dilanggan layar itu. Rute kedua berarti melanggan
   * semuanya dua kali lalu menjaga keduanya tetap sepakat.
   */
  ringkas: boolean;
}

interface Slot {
  id: VisitStepId;
  label: string;
  /**
   * Nama langkah ini pada rantai WALK-IN, bila berbeda (26 Agu 2026).
   *
   * Hanya check-in yang memakainya: "Check-in" adalah ritual mendatangi sebuah toko, dan
   * penjualan di depan van tidak mendatangi siapa pun — yang terjadi di sana adalah sales
   * MEMBUKA transaksi. `langkah(id)` sengaja tetap membalas label bakunya, sebab tab Sinkron
   * memajang kemajuan tanpa mengetahui jenis kunjungannya.
   */
  labelWalkIn?: string;
  route: VisitStepRoute;
  ringkas: boolean;
  /**
   * Apakah langkah ini ADA pada kunjungan dengan keadaan tersebut.
   *
   * Dipisah dari `berlaku`-nya langkah utama: ringkasan muncul karena ada ISINYA, sedangkan
   * langkah utama muncul karena ada PEKERJAANNYA. Menyatukan keduanya membuat ringkasan
   * kosong ikut terpajang pada langkah yang belum disentuh.
   */
  tampil: (keadaan: VisitState) => boolean;
  /**
   * Apakah langkah ini MENINGGALKAN dokumen pada kunjungan itu — penyaring mode riwayat.
   *
   * Sengaja terpisah dari `tampil`, sebab keduanya menjawab pertanyaan yang berbeda:
   * `tampil` = "pekerjaan ini berlaku hari ini", `hasDocument` = "ada yang bisa dibuka di
   * sini". Bedanya paling terlihat pada Stock in slip, yang `tampil`-nya selalu benar —
   * setiap kunjungan boleh menyerahkan barang — padahal kunjungan yang tidak menyerahkan apa
   * pun tak punya sehelai dokumen untuk ditunjukkan.
   */
  hasDocument: (keadaan: VisitState) => boolean;
}

/**
 * Keadaan kunjungan yang menentukan langkah mana yang ada.
 *
 * Seluruhnya boolean dan seluruhnya dibaca dari dokumen — bukan dari pilihan sales. Itu yang
 * membuat roadmap mustahil berselisih dengan layar yang dituju pilnya: keduanya membaca
 * jawaban yang sama.
 */
export interface VisitState {
  /**
   * Kunjungan ini penjualan WALK-IN — pembeli perorangan di depan van (26 Agu 2026).
   *
   * Dua langkah HILANG karenanya, dan keduanya karena sebab yang sama: tak ada rak milik
   * siapa pun untuk dihitung. **Balance stock** menghitung sisa titipan di toko, dan barang
   * walk-in dibawa pulang pembelinya saat itu juga; **Swap** menukar barang yang sudah
   * tertagih dan masih berdiri di rak, dan tumpukan itu pun tak pernah ada di sini.
   *
   * Aturannya sama dengan langkah bersyarat lain: yang tak punya pekerjaan HILANG, bukan
   * dipajang mati — pil yang mengantar ke layar "tidak ada yang perlu dihitung" adalah pil
   * yang mengantar ke jalan buntu.
   *
   * Opsional dan baku `false`: seluruh pemanggil lama berbicara tentang kunjungan outlet.
   */
  isWalkIn?: boolean;
  /**
   * Outlet ini punya slip terbuka dari kunjungan LAIN.
   *
   * "Lain" itu syarat mutlak: slip yang lahir di kunjungan ini baru saja diserahkan, dan
   * menghitung sisanya sekarang berarti mengembalikan barang yang belum sempat dijual toko.
   */
  hasOtherOpenQuotation: boolean;
  /** Ada hitungan balance yang bisa diperiksa — draf terisi maupun sudah terkirim. */
  hasBalanceContent: boolean;
  /** Ada slip yang bisa diperiksa — draf terisi maupun sudah terbit. */
  hasQuotationContent: boolean;
  /**
   * Outlet ini punya TAGIHAN BEREDAR — termasuk yang baru terbit di kunjungan ini.
   *
   * Ia yang memunculkan langkah Pembayaran, dan aturannya sama dengan Balance stock: langkah
   * tanpa pekerjaan HILANG, bukan dipajang mati. Outlet konsinyasi murni yang belum pernah
   * ditagih memang tak punya apa pun untuk dibayar, dan pil yang mengantar ke layar "tidak
   * ada tagihan" adalah pil yang mengantar ke jalan buntu.
   *
   * <b>Termasuk tagihan yang lahir di kunjungan INI</b>, dan itu bagian yang mudah terlewat:
   * slip direct sale menerbitkan invoicenya seketika, jadi pil Pembayaran harus muncul tepat
   * setelah slipnya dikirim — bukan pada kunjungan berikutnya.
   *
   * Opsional dan baku `false`: layar yang belum melanggan daftar tagihan tidak boleh
   * memunculkan langkah yang tak bisa dijawabnya.
   */
  hasOutstandingInvoice?: boolean;
  /** Ada kuitansi kunjungan ini yang bisa diperiksa — antre maupun sudah terkirim. */
  hasReceiptContent?: boolean;
  /**
   * Outlet ini punya SLIP yang barangnya bisa ditukar — termasuk slip yang sudah ditutup.
   *
   * Ia yang memunculkan langkah Swap, dan aturannya sama dengan Balance stock: langkah tanpa
   * pekerjaan HILANG, bukan dipajang mati. Yang ditukar swap selalu barang dari sebuah slip
   * (`quotation_id` wajib), jadi outlet yang belum pernah menerima satu pun slip tak punya
   * apa pun untuk ditukar.
   *
   * <b>Termasuk slip yang SUDAH di-balance</b>, dan itu bagian yang mudah terlewat — justru
   * itu bentuk yang paling lazim: barang yang bisa ditukar adalah barang yang sudah TERTAGIH,
   * dan yang tertagih adalah yang perhitungannya sudah selesai.
   *
   * Opsional dan baku `false`: layar yang belum melanggan daftar slip tidak boleh memunculkan
   * langkah yang tak bisa dijawabnya.
   */
  hasSwappableQuotation?: boolean;
  /** Ada penukaran kunjungan ini yang bisa diperiksa — antre maupun sudah terkirim. */
  hasSwapContent?: boolean;
  /**
   * Kunjungan ini sudah DITUTUP lewat checkout — penyaring mode riwayat.
   *
   * Sengaja BUKAN `() => true` pada slot checkout, walau setiap kunjungan yang selesai pasti
   * melewatinya: kunjungan bertanda TOKO TUTUP tertutup sendiri sejak check-in (§7.1) tanpa
   * pernah menyentuh layar checkout, dan pil yang berdiri di sana mengantar ke layar yang tak
   * punya apa pun untuk ditunjukkan.
   *
   * Opsional dan baku `false`: layar yang belum melanggan keadaan kunjungan tidak boleh
   * memunculkan pil yang tak bisa dijawabnya.
   */
  hasCheckoutContent?: boolean;
  /**
   * Kunjungan ini sudah DITUTUP — roadmap memajang jejaknya, bukan rencananya.
   *
   * Opsional dan baku `false`: layar kunjungan berjalan tak perlu menyebutnya, dan bakunya
   * memang perilaku yang sudah ada sebelum mode ini lahir.
   */
  isHistory?: boolean;
}

const SLOTS: readonly Slot[] = [
  {
    id: "check-in",
    label: "Check-in",
    labelWalkIn: "Mulai",
    /*
     * Check-in punya rutenya SENDIRI sejak 23 Agu 2026 (sebelumnya formnya menumpang layar
     * kunjungan). Layar kunjungan kini hub murni — detail outlet + riwayat — dan hub bukan
     * langkah: ia tempat berangkat dan tempat pulang, bukan pekerjaan yang dikerjakan.
     */
    route: "/trip/activity/check-in",
    ringkas: false,
    tampil: () => true,
    /* Tak ada kunjungan tanpa check-in — itu justru dokumen yang melahirkan sisanya. */
    hasDocument: () => true,
  },
  {
    id: "balance-stock",
    label: "Balance stock",
    route: "/trip/activity/balance",
    ringkas: false,
    /*
     * `hasBalanceContent` ikut MENAHANNYA tetap tampil sesudah hitungannya terkirim
     * (25 Agu 2026) — sebelumnya hanya `hasOtherOpenQuotation`, dan itu bug yang terlihat
     * persis pada kunjungan yang MENGERJAKAN balance: mengirim hitungan menandai slipnya
     * `is_returned`, slip itu berhenti muncul sebagai slip terbuka, dan pil Balance stock
     * lenyap dari roadmap tepat pada gerakan yang baru saja dilakukan sales — bersama
     * satu-satunya jalan menuju hitungan yang barusan dikirimnya.
     *
     * Aturannya sama dengan pil Pembayaran di bawah, dan bukan kebetulan: keduanya langkah
     * yang syaratnya HILANG justru karena pekerjaannya selesai.
     */
    tampil: (keadaan) =>
      !keadaan.isWalkIn && (keadaan.hasOtherOpenQuotation || keadaan.hasBalanceContent),
    hasDocument: (keadaan) => !keadaan.isWalkIn && keadaan.hasBalanceContent,
  },
  {
    id: "balance-summary",
    label: "Ringkasan balance",
    route: "/trip/activity/balance",
    ringkas: true,
    /*
     * TANPA `hasOtherOpenQuotation` (25 Agu 2026). Ringkasan muncul karena ada ISINYA — dan
     * isinya tetap ada sesudah slipnya ditutup. Menuntut slip terbuka di sini membuat
     * ringkasan lenyap tepat ketika ia paling berguna: sesudah hitungannya dikirim.
     */
    tampil: (keadaan) => !keadaan.isWalkIn && keadaan.hasBalanceContent,
    hasDocument: (keadaan) => !keadaan.isWalkIn && keadaan.hasBalanceContent,
  },
  /*
   * Swap DIBANGUN 29 Agu 2026 (Tahap 6), dan dengan itu tak ada lagi langkah ber-`route: null`
   * di rantai ini. Sebelumnya slotnya berdiri sebagai pil bercoret yang mengaku "belum ada di
   * aplikasi" — jawaban tentang APLIKASINYA, bukan tentang kunjungannya, dan itu sebabnya ia
   * dipajang alih-alih dihilangkan seperti langkah yang syaratnya tak terpenuhi.
   *
   * Syaratnya sekarang tentang KUNJUNGANNYA, seperti Balance stock & Pembayaran: yang ditukar
   * adalah barang dari sebuah SLIP, jadi outlet yang belum pernah menerima satu pun slip tak
   * punya apa pun untuk ditukar — dan pil yang mengantar ke layar "tidak ada slip" adalah pil
   * yang mengantar ke jalan buntu.
   */
  {
    id: "swap",
    label: "Swap",
    route: "/trip/activity/swap",
    ringkas: false,
    /*
     * Walk-in TIDAK punya slot ini, dan sebabnya berbeda dari `hasSwappableQuotation` di
     * sebelahnya: yang ditukar swap adalah barang yang sudah tertagih dan masih berdiri di rak
     * toko. Pembeli perorangan membawa pulang barangnya saat itu juga — tumpukan itu tak
     * pernah ada di sini, dan slot yang berdiri di sana bukan janji melainkan salah paham.
     *
     * `hasSwapContent` ikut MENAHANNYA tetap tampil sesudah penukarannya terkirim, aturan yang
     * sama dengan Balance stock & Pembayaran: pil yang lenyap tepat pada gerakan yang baru saja
     * dilakukan sales membuat kunjungan terlihat kehilangan langkah.
     */
    tampil: (keadaan) =>
      !keadaan.isWalkIn && (!!keadaan.hasSwappableQuotation || !!keadaan.hasSwapContent),
    hasDocument: (keadaan) => !keadaan.isWalkIn && !!keadaan.hasSwapContent,
  },
  {
    id: "swap-summary",
    label: "Ringkasan swap",
    route: "/trip/activity/swap",
    ringkas: true,
    /*
     * TANPA `hasSwappableQuotation` — ringkasan muncul karena ada ISINYA, dan isinya tetap ada
     * walau slipnya kelak lenyap dari cache. Menuntut slip di sini membuat ringkasan hilang
     * tepat ketika ia paling berguna: sesudah penukarannya dikirim.
     */
    tampil: (keadaan) => !keadaan.isWalkIn && !!keadaan.hasSwapContent,
    hasDocument: (keadaan) => !keadaan.isWalkIn && !!keadaan.hasSwapContent,
  },
  {
    id: "stock-in-slip",
    label: "Stock in slip",
    route: "/trip/activity/slip",
    ringkas: false,
    tampil: () => true,
    hasDocument: (keadaan) => keadaan.hasQuotationContent,
  },
  {
    id: "slip-summary",
    label: "Ringkasan slip",
    route: "/trip/activity/slip",
    ringkas: true,
    tampil: (keadaan) => keadaan.hasQuotationContent,
    hasDocument: (keadaan) => keadaan.hasQuotationContent,
  },
  {
    id: "payment",
    label: "Pembayaran",
    route: "/trip/activity/payment",
    ringkas: false,
    /*
     * Muncul HANYA bila ada tagihan beredar (keputusan pemilik proyek, 24 Agu 2026). Outlet
     * konsinyasi murni yang belum pernah ditagih tak punya pekerjaan menagih, dan aturannya
     * sama dengan Balance stock: langkah tanpa pekerjaan hilang, bukan dipajang mati.
     *
     * `hasReceiptContent` ikut menahannya tetap tampil sesudah kuitansinya terbit: begitu
     * uangnya masuk, tagihannya bisa saja lunas seluruhnya — dan pil yang lenyap tepat pada
     * gerakan yang baru saja dilakukan sales membuat kunjungan terlihat kehilangan langkah.
     */
    tampil: (keadaan) => !!keadaan.hasOutstandingInvoice || !!keadaan.hasReceiptContent,
    hasDocument: (keadaan) => !!keadaan.hasReceiptContent,
  },
  {
    id: "payment-summary",
    label: "Ringkasan pembayaran",
    route: "/trip/activity/payment",
    ringkas: true,
    tampil: (keadaan) => !!keadaan.hasReceiptContent,
    hasDocument: (keadaan) => !!keadaan.hasReceiptContent,
  },
  {
    id: "checkout",
    label: "Checkout",
    /*
     * Layarnya ADA sejak 24 Agu 2026 (Tahap 4) — sebelumnya `null` bersama swap, dan
     * kunjungan karena itu tak punya satu pun cara ditutup dari aplikasi.
     *
     * Ia langkah TERAKHIR dan tak punya pasangan ringkasan (keputusan pemilik proyek):
     * sesudahnya sales kembali ke hub, jadi tak ada pil yang perlu dibuka lagi. Konfirmasinya
     * cukup lewat dialog di layarnya sendiri, yang sekaligus menyebut isi FOC-nya.
     */
    route: "/trip/activity/checkout",
    ringkas: false,
    tampil: () => true,
    hasDocument: (keadaan) => !!keadaan.hasCheckoutContent,
  },
];

/**
 * Langkah-langkah kunjungan ini, urut dan sudah disaring.
 *
 * Urutannya bukan selera: barang dibereskan lebih dulu, uang ditagih belakangan. Balance
 * stock mendahului stock in slip karena invariannya — satu outlet paling banyak satu slip
 * terbuka — hanya bisa dijaga bila slip lama ditutup dulu, baru yang baru lahir. Swap
 * mendahului pembayaran sebab menagih lebih dulu berarti menghitung uang atas keadaan barang
 * yang masih akan berubah di langkah berikutnya.
 *
 * <b>Swap mendahului stock in slip pula</b> (30 Agu 2026, keputusan pemilik proyek), dan
 * sebabnya bukan sekadar kerapian: kedua langkah pertama membereskan slip LAMA — yang
 * dihitung balance dan yang barangnya ditukar sama-sama sudah ada di rak sejak kunjungan
 * sebelumnya — sedangkan stock in slip menyerahkan barang BARU. Ada akibat teknisnya juga:
 * barang pengganti pada swap KELUAR dari van sebagai `GOOD` (`SwapServiceImpl.swapMoves`),
 * sementara slip memindahkan saldo van ke lokasi outlet. Slip yang berjalan lebih dulu bisa
 * menguras saldo yang dibutuhkan penukaran, dan yang ditolak `STOCK_INSUFFICIENT` adalah
 * penukaran yang sah — di depan pemilik toko yang barangnya memang rusak.
 *
 * Pada kunjungan yang sudah ditutup (`isHistory`) penyaringnya BERGANTI, bukan bertambah:
 * yang dipajang adalah langkah yang meninggalkan DOKUMEN. Langkah ringkasan tetap ikut —
 * ia langkah tersendiri, bukan hiasan langkah isiannya — dan hilang bersama langkah utamanya
 * ketika dokumennya memang tak ada.
 */
export function langkahKunjungan(keadaan: VisitState): VisitStepDef[] {
  const lolos = keadaan.isHistory
    ? (slot: Slot) => slot.hasDocument(keadaan)
    : (slot: Slot) => slot.tampil(keadaan);
  return SLOTS.filter(lolos).map(({ id, label, labelWalkIn, route, ringkas }) => ({
    id,
    label: keadaan.isWalkIn ? (labelWalkIn ?? label) : label,
    route,
    ringkas,
  }));
}

/** Definisi satu langkah menurut id, tanpa penyaringan; `null` bila idnya tak dikenal. */
export function langkah(id: string): VisitStepDef | null {
  const slot = SLOTS.find((item) => item.id === id);
  return slot
    ? { id: slot.id, label: slot.label, route: slot.route, ringkas: slot.ringkas }
    : null;
}

/**
 * Langkah BERIKUTNYA yang punya layar; `null` bila rantainya habis.
 *
 * Dihitung dari daftar yang SUDAH disaring, jadi ia tak pernah mengantar ke langkah yang
 * tidak berlaku. `route === null` disaring terpisah: itu langkah yang modulnya belum
 * dibangun — dan sejak swap dibangun (29 Agu 2026) penyaring itu tak melayani satu langkah
 * pun. Ia DIPERTAHANKAN, bukan dihapus: rantai ini masih akan bertambah (§7.4), dan langkah
 * baru yang belum punya layar tak boleh diam-diam menjadi tujuan "Lanjut".
 *
 * Rantainya berakhir di CHECKOUT: setiap kunjungan kini punya penutup yang bisa dijalankan
 * sales sendiri.
 */
export function langkahBerikutnya(
  sekarang: VisitStepId,
  keadaan: VisitState,
): VisitStepDef | null {
  const daftar = langkahKunjungan(keadaan);
  const posisi = daftar.findIndex((step) => step.id === sekarang);
  if (posisi < 0) return null;
  return daftar.slice(posisi + 1).find((step) => step.route !== null) ?? null;
}

/**
 * Boleh tidaknya sebuah langkah DITUJU lewat bilah roadmap.
 *
 * Rantai berjalan satu arah, dan tanpa jalan kembali, langkah yang telanjur dilewati baru
 * bisa dikerjakan pada kunjungan berikutnya — sales yang salah menekan "Lewati" pada
 * pembayaran harus menutup kunjungan tanpa mencatat uang yang sudah diterimanya. Bilah
 * roadmap adalah jalan kembali itu, dan tidak menambah satu pun tempat baru untuk dihafal.
 *
 * Berpindah lewat bilah ini AMAN terhadap isian yang belum selesai: draf tiap langkah
 * tersimpan sendiri di perangkat.
 */
export function bolehDituju(step: VisitStepId): boolean {
  return langkah(step)?.route != null;
}

/**
 * Parameter rute sebuah langkah — termasuk penanda `ringkas` bila ia langkah ringkasan.
 *
 * Dikumpulkan di sini, bukan di tiap layar: tiga layar memanggil navigasi yang sama, dan
 * penanda yang terlewat di salah satunya menghasilkan langkah ringkasan yang membuka form.
 */
export function paramLangkah(
  step: VisitStepDef,
  /**
   * `null` pada rantai WALK-IN (26 Agu 2026) — penjualan di depan van tak beroutlet.
   *
   * Parameternya DIHILANGKAN, bukan diisi string kosong: expo-router MENGGABUNGKAN parameter
   * pada rute yang sama, jadi `outletId=""` yang tertinggal akan terbawa ke langkah
   * berikutnya lalu dibaca layar sebagai outlet yang ada tapi tak dikenal — dan layar itu
   * akan mengaku gagal memuat outlet yang memang tak pernah ada.
   */
  outletId: string | null,
  activityId: string,
): Record<string, string> {
  return {
    ...(outletId ? { outletId } : {}),
    activityId,
    /*
     * `ringkas` SELALU disebut, termasuk saat nilainya "0".
     *
     * expo-router MENGGABUNGKAN parameter pada rute yang sama, bukan menggantinya. Karena
     * langkah ringkasan berbagi rute dengan layar isiannya, menghilangkan penanda ini saat
     * kembali ke isian membuat `ringkas=1` yang lama tertinggal — dan pil "Stock in slip"
     * ditekan berkali-kali tanpa layar berpindah dari ringkasannya.
     */
    ringkas: step.ringkas ? "1" : "0",
  };
}

/**
 * HUB tempat rantai ini berangkat dan pulang — dua bentuk, satu jawaban (26 Agu 2026).
 *
 * <b>Ada di sini, bukan disalin ke lima layar langkah.</b> Setiap layar menutup dirinya
 * dengan `dismissTo` ke hub, dan sebelum walk-in ada hanya SATU hub sehingga alamatnya boleh
 * ditulis di tempat. Sekarang ada dua, dan alamat yang disalin lima kali akan menyimpang
 * persis di layar yang paling jarang dibuka dari rantai walk-in — sales lalu terlempar ke
 * halaman outlet yang tak pernah ada.
 */
export function ruteHub(outletId: string | null): {
  pathname: "/trip/activity/[outletId]" | "/trip/walk-in";
  params: Record<string, string>;
} {
  return outletId
    ? { pathname: "/trip/activity/[outletId]", params: { outletId } }
    : { pathname: "/trip/walk-in", params: {} };
}

/**
 * Kunjungan yang tak bisa diubah lagi — layarnya baca-saja.
 *
 * Aturannya menyalin `useOutletActivities.open` (`STARTED` + `NORMAL` = masih terbuka), dan
 * salinan itu memang disengaja: hub dan ketiga layar langkah harus mustahil berselisih tentang
 * kunjungan mana yang masih boleh diisi. Bila keduanya menghitung dengan cara berbeda, ada
 * layar yang memajang form untuk kunjungan yang sudah ditutup — dan kiriman itu baru ditolak
 * server jauh sesudah sales mengetiknya.
 *
 * Bentuk argumennya STRUKTURAL, bukan `Activity` utuh: `shared/lib` tak perlu tahu apa lagi
 * yang dibawa entitas itu, dan pemanggil yang cuma memegang dua field pun tetap bisa bertanya.
 */
export function isVisitLocked(visit: {
  status: "STARTED" | "COMPLETED" | "CANCELED";
  serviceType: "NORMAL" | "CLOSED";
}): boolean {
  return !(visit.status === "STARTED" && visit.serviceType === "NORMAL");
}
