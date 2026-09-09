import type { FileKind, SyncPullData } from "@anekasnack/contracts";
import type {
  Activity,
  CargoReceivedItem,
  CargoShipment,
  Expense,
  FocTransaction,
  Invoice,
  LoginResult,
  Outlet,
  Quotation,
  Receipt,
  StockCondition,
  StockTitip,
  Swap,
  TopupRequest,
  TripStatus,
  User,
} from "@anekasnack/types";
import type { LoginCredentials, OutboxEntry, SessionStatus } from "./types";

/**
 * Kontrak yang DIMILIKI lapisan usecase dan DIIMPLEMENTASI adapter
 * (`db/dao/outbox.dao.ts`, `adapters/*`). Arahnya sengaja terbalik:
 * `core/` tak pernah mengimpor adapter — perakitannya di `core/container.ts`.
 * Itu yang membuat usecase bisa diuji tanpa SQLite, HTTP, maupun RN.
 */

export interface OutboxPort {
  listAll(): OutboxEntry[];
  enqueue(entry: OutboxEntry): void;
  update(entry: OutboxEntry): void;
  /** Satu entri menurut `clientId`; `null` bila sudah tidak ada di antrean. */
  find(clientId: string): OutboxEntry | null;
  /**
   * Buang satu entri dari antrean — PERMANEN, dan satu-satunya penghapusan baris outbox
   * di seluruh aplikasi.
   *
   * Ada karena entri yang salah tak punya jalan keluar sebelumnya: satu-satunya saran di
   * tab Sinkron adalah mencatat ulang lewat layar asalnya, dan itu justru melahirkan
   * DUPLIKAT sebab entri lamanya tetap mengantre. Bentuk yang dipilih adalah
   * batal-lalu-catat-ulang, bukan pengeditan payload — mengubah isi entri yang sudah
   * membawa `idempotencyKey` berarti kunci yang sama menjanjikan dua badan berbeda, dan
   * yang menyimpan janji itu adalah cache idempotency server.
   */
  remove(clientId: string): void;
}

/**
 * Pengirim satu mutasi ke server. Implementasi nyata memanggil `apiFetch`
 * dengan `X-Idempotency-Key`; implementasi mock menyelesaikan tanpa jaringan.
 * Melempar bila gagal — usecase yang memutuskan retry vs `needs_review`.
 */
export interface SyncTransportPort {
  dispatch(entry: OutboxEntry): Promise<void>;
}

/**
 * Unggah berkas bukti yang menunggu di perangkat (§17, D10).
 *
 * Ada sebagai port, bukan panggilan langsung, karena urutannya adalah LOGIKA yang harus
 * bisa diuji tanpa jaringan: foto diunggah lebih dulu, URI lokal di payload ditukar URL
 * hasilnya, BARU dokumennya dikirim. Dibalik urutannya, dokumen mendarat di server sambil
 * menjanjikan bukti yang isinya belum ada — dan tidak ada percobaan ulang yang bisa
 * memperbaikinya, sebab dokumennya sudah diterima.
 */
export interface FilePort {
  /**
   * Unggah berkas lokal; kembalikan URL publik per URI, **urut sama dengan masukannya**.
   * Melempar bila gagal — pemanggil memperlakukannya seperti kegagalan kirim biasa,
   * yaitu dicoba lagi pada siklus berikutnya.
   */
  upload(uris: readonly string[], kind: FileKind, tripId: string): Promise<string[]>;
  /**
   * Buang berkas lokal yang sudah tidak dibutuhkan. **Tidak pernah melempar**: berkas yang
   * hilang adalah keadaan lumrah, dan kegagalan membersihkan tidak boleh menjatuhkan
   * pengurasan antrean yang baru saja berhasil.
   *
   * Dipakai untuk berkas yang TAK AKAN pernah diunggah — entri yang dibatalkan sales. Berkas
   * yang sudah terunggah punya jalurnya sendiri; lihat {@link retain}.
   */
  discard(uris: readonly string[]): void;
  /**
   * Simpan berkas yang BARU SAJA terunggah sebagai salinan lokal URL-nya (K15).
   *
   * <b>Menggantikan pembuangan yang dulu terjadi di titik ini.</b> Bukti lapangan tersimpan
   * di server sebagai URL, dan tanpa jaringan `<Image>` yang menunjuknya gagal DIAM-DIAM —
   * kotak kosong tanpa keterangan. Justru sales yang offline-lah yang paling sering
   * membukanya: menjawab sanggahan pemilik toko atas barang yang dititipkan minggu lalu.
   * Berkasnya sudah ada di perangkat dan kuotanya sudah dibayar saat mengunggah, jadi
   * membuangnya lalu mengunduhnya kembali nanti adalah dua perjalanan jaringan untuk gambar
   * yang sama.
   *
   * **Tidak pernah melempar**, alasan yang sama dengan {@link discard}: cache adalah
   * kenyamanan, dan kegagalannya cukup membuat layar jatuh kembali ke URL jarak-jauh.
   */
  retain(entries: readonly { localUri: string; remoteUrl: string }[]): void;
}

/**
 * Port non-deterministik. Tanpa ini `new Date()` dan `uuid()` terkubur di dalam
 * usecase dan hasilnya tidak bisa diuji.
 */
export interface ClockPort {
  now(): Date;
  /**
   * Zona waktu PERANGKAT (id IANA), mis. `"Asia/Makassar"`.
   *
   * Ada di sini karena setiap dokumen membawa `createdTz` yang dikirim KLIEN di body
   * (keputusan terkunci #8). Membacanya di server salah dua kali: server berjalan di UTC
   * (`UtcTimeZoneVerifier`), dan outbox mobile di-push BELAKANGAN — jadi header pun akan
   * merekam zona saat sinkron, bukan zona saat sales benar-benar mencatatnya di lapangan.
   */
  timeZone(): string;
}

export interface IdPort {
  uuid(): string;
}

/**
 * Pemulihan sesi saat server menolak dengan 401. Diimplementasi lapisan auth dan
 * didaftarkan ke HTTP client lewat `setAuthCallbacks()` — supaya `services/http`
 * tidak perlu mengimpor `features` (arah dependensi tetap satu arah).
 */
export interface AuthRefreshPort {
  /** Tukar refresh token. `true` = akses token baru sudah tersimpan. */
  tryRefresh(): Promise<boolean>;
  /** Sesi tidak bisa dipulihkan — paksa logout. */
  onUnauthorized(): void;
}

/* ── Sync pull ─────────────────────────────────────────────────────────── */

export interface SyncPullTransportPort {
  /** Ambil delta sejak `since`; `null` = pull penuh pertama. Melempar bila gagal. */
  fetchDelta(since: string | null): Promise<SyncPullData>;
}

/**
 * Cache lokal sisi tulis untuk hasil pull. Dipetakan ke `db/dao/*` oleh adapter;
 * usecase tidak tahu ada SQLite di baliknya.
 */
export interface SyncCachePort {
  getSyncedAt(): string | null;
  /*
   * Namanya `replace…`, bukan `upsert…`, dan itu KONTRAK — bukan selera penamaan.
   * Potret `/sync/pull` selalu penuh (§15.1), dan hanya memuat yang masih berlaku:
   * invoice yang lunas, outlet yang sudah melunasi, dan harga yang dicabut owner
   * MENGHILANG dari payload alih-alih dikirim bernilai nol. Implementasi yang sekadar
   * menimpa akan membiarkan ketiganya hidup selamanya di perangkat — dan ketiganya
   * kesalahan uang yang tidak terlihat sebagai kerusakan di layar.
   */
  replaceProducts(items: SyncPullData["products"]): void;
  replaceOutlets(items: SyncPullData["outletsAssigned"]): void;
  /**
   * Isi price code (§4.6). Yang disimpan adalah BAHAN harga, bukan hasilnya: outlet
   * membawa `priceCodeId`-nya sendiri di `replaceOutlets`, dan yang mempertemukan
   * keduanya adalah resolver di `@anekasnack/calc`.
   */
  replacePriceCodeItems(items: SyncPullData["priceCodeItems"]): void;
  /**
   * Provinsi & golongan harga — bahan pemilih pada form outlet baru (UC-S-05).
   *
   * Keduanya berbeda dari koleksi lain di port ini: isinya sama untuk SEMUA sales, bukan
   * potret yang dilingkupi trip atau tagihan seseorang. Karena itu implementasinya
   * menolak muatan KOSONG alih-alih mengosongkan tabelnya — potret kosong pada data yang
   * tak berlingkup jauh lebih mungkin berarti backend belum memasang bagiannya daripada
   * berarti daftarnya benar-benar habis, dan pemilih provinsi yang kosong mengunci
   * seluruh form.
   */
  replaceProvinces(items: SyncPullData["provinces"]): void;
  replacePriceCodeOptions(items: SyncPullData["priceCodeOptions"]): void;
  /**
   * Price code yang menghargai penjualan WALK-IN; `null` bila server tak punya satu.
   *
   * Terpisah dari {@link replacePriceCodeItems} walau datang bersamanya: yang itu ISI harga,
   * yang ini PENUNJUK ke salah satunya. Perangkat meresolusi harga sendiri saat offline
   * (`createPriceResolver`) dan bertanya memakai `priceCodeId` — penandanya di server adalah
   * KODE, yang tidak ikut terkirim, jadi tanpa penunjuk ini perangkat memegang harganya
   * tetapi tak tahu yang mana miliknya.
   */
  setWalkInPriceCodeId(value: SyncPullData["walkInPriceCodeId"]): void;
  setActiveTrip(trip: SyncPullData["activeTrip"]): void;
  replaceInvoices(items: SyncPullData["outstandingInvoices"]): void;
  replaceReceivables(items: SyncPullData["receivables"]): void;
  /**
   * Dokumen kunjungan trip berjalan — slip (termasuk yang SUDAH diretur) dan balance-nya.
   *
   * Terpisah dari `replaceInvoices`/`replaceReceivables` karena isinya menjawab pertanyaan
   * lain: yang itu pekerjaan yang MASIH harus dikerjakan, yang ini RIWAYAT apa yang sudah
   * terjadi. Riwayat sebelumnya hidup hanya di perangkat yang mencatatnya — hilang permanen
   * begitu sales ganti HP atau menghapus data lokal.
   */
  replaceVisitDocuments(docs: SyncPullData["visitDocuments"]): void;
  setSyncedAt(value: string): void;
}

/* ── Mutasi lapangan sales (§6.2–6.4, §12) ─────────────────────────────── */

/**
 * Trip yang sedang dijalani — konteks WAJIB setiap mutasi lapangan.
 *
 * Sengaja mengembalikan bentuk sempit, bukan `Trip` utuh: usecase hanya perlu tahu trip
 * mana, van-nya di mana, dan apakah statusnya mengizinkan. Membawa seluruh entity ke sini
 * membuat perubahan kolom trip merembet ke test usecase yang tak ada urusannya.
 */
export interface TripContextPort {
  current(): { id: string; vanLocationId: string; status: TripStatus } | null;
}

/**
 * Potret saldo stok di perangkat — dasar penolakan dini mutasi yang pasti ditolak server
 * karena barangnya tidak cukup, sekaligus tempat akibat mutasi itu dicatat.
 *
 * Tetap terpisah dari {@link FieldDocsCachePort} walau keduanya kini menulis: yang itu
 * menyimpan DOKUMEN yang belum diketahui server, yang ini SALDO yang digerakkan dokumen.
 *
 * **Per (produk, KONDISI), bukan hanya `GOOD`.** Penitipan boleh membawa OBBF maupun barang
 * rusak — justru itu gunanya: van yang penuh barang tak terjual tidak menyisakan tempat
 * untuk barang jualan. Yang harus dijaga adalah saldo per kondisi, sebab menitipkan 10 pcs
 * rusak dari van yang hanya berisi 10 pcs bagus tetap dokumen yang pasti ditolak server.
 *
 * **Angkanya bisa BASI**, dan itu diterima sadar: ia potret sinkron terakhir. Konsekuensinya
 * pagar ini menolak yang JELAS salah, bukan menjamin yang lolos pasti diterima — otoritas
 * tetap milik server (`STOCK_INSUFFICIENT`). Menolak lebih awal tetap jauh lebih murah:
 * begitu entri masuk antrean, satu-satunya yang menemukan cacatnya adalah server, lima kali
 * percobaan kemudian, jauh dari layar yang bisa memperbaikinya.
 */
export interface StockSnapshotPort {
  /**
   * `"<productId>:<condition>"` → qty di lokasi itu. Pasangan tanpa saldo cukup ABSEN dari
   * peta — pemanggil yang menerjemahkan absen menjadi nol (pola `TripClient`).
   *
   * Kuncinya digabung, bukan peta bersarang: pemanggilnya selalu bertanya tentang PASANGAN
   * (produk ini, kondisi ini), dan peta bersarang memaksa setiap pemanggil menulis dua
   * pemeriksaan `undefined` yang salah satunya pasti terlewat.
   */
  qtyByProductCondition(locationId: string): Record<string, number>;
  /**
   * Geser saldo lokasi itu sebesar delta tiap (produk, kondisi) — OPTIMISTIC, saat dokumen
   * yang menggerakkannya masuk ANTREAN.
   *
   * Ada sejak 22 Agu 2026, dan sebelumnya potret ini hanya bisa DIBACA. Akibatnya muncul
   * pada sales yang offline — sejak kunjungan KEDUA, bukan di ujung hari: barang yang sudah
   * diserahkan lewat slip masih terhitung ada, sehingga slip berikutnya meloloskan barang
   * yang tak ada di van; dan barang yang pulang lewat balance belum terhitung kembali,
   * sehingga slip berikutnya ditolak padahal barangnya justru ada. Keduanya lolos tanpa
   * terlihat rusak, sebab angkanya memang konsisten dengan potret yang salah.
   *
   * Kebenarannya tetap milik server: penyegaran berikutnya menimpa seluruh saldo lokasi itu.
   * Yang dijaga di sini hanya rentang antara mencatat dan tersinkron. Konsekuensi yang belum
   * ditutup dan sengaja disebut: entri yang DIBATALKAN di tab Sinkron tidak mengembalikan
   * delta-nya — saldo lokal tetap meleset sampai penyegaran berikutnya memperbaikinya.
   *
   * **Baris yang jatuh ke nol DIBIARKAN bernilai nol, tidak dihapus** — "nol" dan "tidak
   * pernah ada" dibaca berbeda oleh layar Muatan van: yang pertama berarti produknya HABIS,
   * dan itu justru yang perlu terlihat.
   */
  applyDelta(locationId: string, deltas: readonly StockDelta[]): void;
}

/** Satu perubahan saldo untuk {@link StockSnapshotPort.applyDelta}; negatif = keluar. */
export interface StockDelta {
  productId: string;
  condition: StockCondition;
  delta: number;
}

/** Kunci peta {@link StockSnapshotPort.qtyByProductCondition} — satu tempat, dua pemakai. */
export function kunciStok(productId: string, condition: string): string {
  return `${productId}:${condition}`;
}

/**
 * Penulisan OPTIMISTIC dokumen lapangan ke cache lokal.
 *
 * Terpisah dari `SyncCachePort` karena perannya berbeda: yang itu menulis apa yang
 * DIKATAKAN server, yang ini menulis apa yang BELUM diketahui server. Menyatukannya akan
 * mengaburkan satu-satunya hal yang membedakan keduanya di layar — penanda "menunggu
 * terkirim".
 */
export interface FieldDocsCachePort {
  /**
   * Kunjungan yang baru dicatat di lapangan (§7.1).
   *
   * Tak punya pasangan `prune…` seperti dokumen lain, dan itu akibat langsung dari
   * id-dari-klien: baris ini BERBAGI id dengan versi servernya, jadi jawaban server
   * menimpanya begitu sinkron berjalan — tak ada yang perlu ditautkan maupun dibuang.
   */
  insertPendingActivity(activity: Activity): void;
  /** Kunjungan menurut id — dipakai pagar "sudah ada kunjungan terbuka di outlet ini". */
  findActivity(id: string): Activity | null;
  /**
   * Tandai kunjungan sudah DITUTUP — OPTIMISTIC, saat checkout-nya mengantre (§10.A.1).
   *
   * Menunggu server berarti hub kunjungan terus melempar sales kembali ke rantai yang baru
   * saja ia selesaikan: penunjuk langkahnya sudah habis, tetapi kunjungannya masih terbaca
   * `STARTED` — dan di daerah tanpa sinyal keadaan itu bertahan berjam-jam.
   */
  markActivityCompleted(id: string, completedAt: string): void;
  /** Batalkan penandaan di atas — dipakai saat entri antrean checkout dibatalkan. */
  unmarkActivityCompleted(id: string): void;
  /**
   * Barang gratis yang baru dicatat di lapangan (§10.A.1) — langsung terlihat, bertanda
   * belum terkirim. Berbagi id dengan versi servernya (J8), jadi tak ada yang perlu
   * ditautkan.
   */
  insertPendingFoc(foc: FocTransaction): void;
  /** Buang FOC optimistic yang entri antreannya DIBATALKAN. */
  removePendingFoc(id: string): void;
  /**
   * Slip yang baru diterbitkan di lapangan — langsung terlihat di menu Balance stock,
   * bertanda belum terkirim.
   */
  /**
   * Sisipkan invoice yang lahir di perangkat (balance stock & direct sale).
   *
   * Ada supaya tagihan tidak menunggu jaringan: outlet membayar di tempat, dan kuitansi
   * atasnya menunjuk id invoice. Nomornya tetap milik server -- baris ini lahir tanpa
   * `docNo`, dan layar wajib mengatakannya.
   */
  insertPendingInvoice(invoice: Invoice): void;
  /**
   * Tagihan BEREDAR milik satu outlet — bahan pagar kuitansi (§8.5).
   *
   * Dibaca usecase sendiri, tidak diterima sebagai masukan dari layar, dan itu bukan
   * formalitas: yang dijaga di sini adalah bahwa uang tidak dialokasikan ke tagihan milik
   * outlet lain maupun ke tagihan yang sudah lunas — dua hal yang justru akan salah bila
   * angkanya datang dari layar yang mungkin memegang daftar lama.
   *
   * Yang sudah `PAID`/`VOID` TIDAK ikut: keduanya tak bisa menerima pembayaran, dan
   * menawarkannya berarti mengantre kiriman yang pasti ditolak server.
   */
  listOutstandingInvoices(outletId: string): Invoice[];
  /**
   * Tagihan BEREDAR milik satu penjualan WALK-IN (26 Agu 2026).
   *
   * <b>Terpisah dari {@link listOutstandingInvoices}, dan tidak bisa menumpang padanya.</b>
   * Tagihan walk-in ber-`outletId` null, jadi tak ada outlet yang bisa ditanyakan; sedangkan
   * "semua tagihan tanpa outlet" akan MENGGABUNGKAN dua penjualan van yang terbuka bersamaan
   * di perangkat yang sama — dan uang yang diterima untuk yang satu lalu menutup yang lain,
   * meninggalkan penjualan kedua menunggak kepada pembeli yang sudah pergi.
   *
   * Rantainya `activity → slip → tagihan`: slip menyimpan `invoiceId`-nya, dan tautan itu
   * ikut di muatan sync sehingga selamat dari penyegaran.
   */
  listOutstandingWalkInInvoices(activityId: string): Invoice[];
  insertPendingQuotation(quotation: Quotation): void;
  /** Slip menurut id — bahan pagar balance (isi slip menentukan batas retur). */
  findQuotation(id: string): Quotation | null;
  /**
   * Slip yang masih TERBUKA di sebuah outlet; `null` bila tidak ada.
   *
   * Dipakai dua pagar sekaligus: menu Balance stock hanya muncul bila ini terisi, dan
   * Stock in slip ditolak selama ini terisi (J10). Satu sumber untuk keduanya — dua
   * pembacaan yang berbeda akan berselisih tepat saat salah satunya paling dibutuhkan.
   */
  findOpenQuotation(outletId: string): Quotation | null;
  /**
   * Tandai slip sudah di-balance — OPTIMISTIC, saat mutasinya mengantre.
   *
   * Menunggu server berarti sales ditawari menghitung ulang rak yang barusan selesai
   * dihitungnya, dan hitungan kedua mengantre sebagai dokumen kedua.
   *
   * DITANDAI, bukan dibuang. Daftar slip terbuka memang sudah menyaring yang sudah diretur,
   * jadi menandai cukup untuk melepas menu Balance stock; yang HILANG bila barisnya dibuang
   * adalah riwayatnya. Layar riwayat kunjungan menyebut slip yang ditutup sebuah balance,
   * dan slip konsinyasi lazimnya lahir di trip SEBELUMNYA — tak ada penyegaran yang
   * membawanya kembali, sehingga riwayat cuma bisa menulis "balance atas slip yang tidak
   * diketahui".
   */
  markQuotationReturned(id: string): void;
  /** Batalkan penandaan di atas -- dipakai saat entri antrean balance dibatalkan. */
  unmarkQuotationReturned(id: string): void;
  /** Buang tagihan optimistic yang entri antreannya dibatalkan. */
  removePendingInvoice(id: string): void;
  /**
   * Buang baris slip sama sekali — HANYA untuk entri antrean yang DIBATALKAN
   * (`cancel-mutation`), tak pernah untuk slip yang di-balance.
   *
   * Bedanya dengan {@link markQuotationReturned} bukan selera: slip yang dibatalkan tak
   * pernah sampai ke server, jadi tak ada dokumen yang riwayat mana pun bisa tunjuk. Slip
   * yang di-balance sebaliknya — ia dokumen yang sudah terbit, dan membuangnya di sini
   * menghapus satu-satunya salinan lokalnya.
   */
  removeQuotation(id: string): void;
  /**
   * Buang baris kunjungan optimistic yang entrinya DIBATALKAN.
   *
   * Terpisah dari `prunePending` karena kunjungan memakai id dari klien (J8), bukan
   * `clientId` entri outbox — mekanisme itu tak punya pegangan untuk menemukannya. Dan
   * penyegaran tak akan menjemputnya: `replaceForTrip` sengaja hanya membuang baris
   * `synced = true` supaya check-in tanpa sinyal tidak lenyap sebelum sempat terkirim.
   */
  removePendingActivity(id: string): void;
  /**
   * Kuitansi yang baru dicatat di lapangan (§8.5) — langsung terlihat, bertanda belum
   * terkirim.
   *
   * Berbagi id dengan versi servernya (J8), jadi tak ada yang perlu ditautkan: jawaban server
   * menimpanya pada penyegaran berikutnya.
   */
  insertPendingReceipt(receipt: Receipt): void;
  /**
   * Kuitansi menurut id — dipakai pembatalan, yang harus membaca ALOKASINYA sebelum
   * membuang barisnya. Payload entri antrean tidak membawa alokasi itu.
   */
  findReceipt(id: string): Receipt | null;
  /** Buang kuitansi optimistic yang entri antreannya DIBATALKAN. */
  removePendingReceipt(id: string): void;
  /**
   * Tukar barang yang baru dicatat di lapangan (§11.5) — langsung terlihat, bertanda belum
   * terkirim.
   *
   * Berbagi id dengan versi servernya (J8), jadi tak ada yang perlu ditautkan: jawaban server
   * menimpanya pada penyegaran berikutnya.
   */
  insertPendingSwap(swap: Swap): void;
  /** Buang penukaran optimistic yang entri antreannya DIBATALKAN. */
  removePendingSwap(id: string): void;
  /**
   * Outlet yang baru DIDAFTARKAN sales dari lapangan (UC-S-05).
   *
   * Ia bukan dokumen kunjungan seperti tetangganya di port ini, tetapi semantiknya sama
   * persis — baris yang BELUM diketahui server, ditandai "belum tersinkron" di layar — dan
   * port kedua yang isinya satu pasang method hanya menambah tautan tanpa menambah
   * jaminan.
   *
   * Idnya datang dari klien (pola J8), jadi baris ini berbagi id dengan versi servernya:
   * jawaban `/sync/pull` menimpanya, dan tak ada yang perlu ditautkan lewat `clientId`.
   * Itu pula yang membuat kunjungan ke outlet ini bisa dicatat di menit berikutnya, masih
   * offline, sebelum pendaftarannya sempat terkirim.
   */
  insertPendingOutlet(outlet: Outlet, sekarang: string): void;
  /**
   * Buang outlet lokal yang entri antreannya DIBATALKAN — beserta keanggotaannya di rencana
   * kunjungan trip berjalan, yang ikut ditambahkan saat mendaftarkannya.
   */
  removePendingOutlet(id: string): void;
  /**
   * Geser sisa tagihan sebesar alokasi sebuah kuitansi — OPTIMISTIC, saat kuitansi mengantre.
   *
   * <b>Kenapa ini port tersendiri, bukan bagian `insertPendingReceipt`.</b> Keduanya memang
   * selalu dipanggil bersama saat mencatat, tetapi TIDAK saat membatalkan: pembatalan
   * membuang barisnya dan MEMBALIK geserannya, dan menggabungkan keduanya berarti pembalikan
   * harus menebak alokasi dari baris yang sudah dihapusnya sendiri.
   *
   * `arah` +1 saat mencatat, -1 saat membatalkan — satu aturan untuk dua arah. Dua salinan
   * akan menyimpang tepat pada pembayaran yang PERSIS melunasi lalu dibatalkan, dan yang
   * menyimpang di situ bukan angka melainkan STATUS tagihan.
   */
  shiftInvoicePaid(
    lines: readonly { invoiceId: string; allocatedAmount: number }[],
    arah: 1 | -1,
  ): void;
  insertPendingExpense(expense: Expense): void;
  insertPendingTopup(request: TopupRequest): void;
  insertPendingTitip(titip: StockTitip): void;
  /** Terapkan pengambilan sebagian: `pickedQty` naik, status ikut bila seluruh baris habis. */
  applyPendingTitipPickup(titip: StockTitip): void;
  findTitip(id: string): StockTitip | null;
  /**
   * Tandai kiriman sudah diambil sebelum servernya tahu — **berikut jumlah yang benar-benar
   * diterima**.
   *
   * Angka itu dulu dibuang di sini: usecase sudah memegangnya (ia baru saja mengantre
   * payload-nya) tetapi hanya `status` yang tersimpan, sehingga riwayat di perangkat cuma
   * bisa memajang isi surat jalan sampai ada jaringan — dan justru saat tak ada jaringan
   * pertanyaan "berapa yang tadi saya terima" paling sering ditanyakan.
   *
   * `shippedQty`/`variance` sengaja TIDAK ikut: keduanya milik server (`variance` kolom
   * GENERATED di database), dan sisi klien menghitungnya lewat `@anekasnack/calc` dari
   * packing list yang sudah ada di baris yang sama.
   */
  markCargoPickedUp(
    shipmentId: string,
    pickup: {
      pickedAt?: string | null;
      /** Catatan SALES — disimpan sebagai `pickupNotes`, terpisah dari catatan gudang. */
      notes?: string | null;
      receivedItems: CargoReceivedItem[];
    },
  ): void;
  findCargo(id: string): CargoShipment | null;
}

/* ── Sesi ──────────────────────────────────────────────────────────────── */

/** Impl auth (mock/http) — di-switch di `features/auth/api/index.ts`. */
export interface AuthApiPort {
  login(creds: LoginCredentials): Promise<LoginResult>;
  refresh(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }>;
  me(): Promise<User>;
  logout(): Promise<void>;
}

/** Penyimpanan token aman. `clearAll` sengaja MEMPERTAHANKAN email login terakhir. */
export interface TokenStoragePort {
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  saveTokens(accessToken?: string, refreshToken?: string): Promise<void>;
  saveUserId(userId: string): Promise<void>;
  clearAll(): Promise<void>;
}

/** State sesi yang dilihat UI + reset store efemeral saat logout. */
export interface SessionStatePort {
  setUser(user: User | null): void;
  setStatus(status: SessionStatus): void;
  resetAll(): void;
}
