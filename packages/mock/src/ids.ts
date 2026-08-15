/** UUID stabil untuk fixtures — konsisten lintas file agar relasi valid. */
export const IDS = {
  // Users (email seed = *@anekasnack.com, password123)
  userOwner: "10000000-0000-4000-8000-000000000001",
  userWarehouse: "10000000-0000-4000-8000-000000000002",
  userSales: "10000000-0000-4000-8000-000000000003",
  // Roles (V003 seed). Id-nya perlu disebut sejak layar Pengguna ada: `roleId` adalah
  // yang benar-benar dikirim ke `POST/PUT /users`, bukan namanya.
  roleOwner: "11000000-0000-4000-8000-000000000001",
  roleWarehouse: "11000000-0000-4000-8000-000000000002",
  roleSales: "11000000-0000-4000-8000-000000000003",
  // Categories
  catKeripik: "20000000-0000-4000-8000-000000000001",
  catKerupuk: "20000000-0000-4000-8000-000000000002",
  // Products
  prodSanjai: "30000000-0000-4000-8000-000000000001",
  prodKarak: "30000000-0000-4000-8000-000000000002",
  prodRendang: "30000000-0000-4000-8000-000000000003",
  prodJangek: "30000000-0000-4000-8000-000000000004",
  prodSanjaiBesar: "30000000-0000-4000-8000-000000000005",
  prodKarakBesar: "30000000-0000-4000-8000-000000000006",
  prodTalas: "30000000-0000-4000-8000-000000000007",
  prodSanjaiPedas: "30000000-0000-4000-8000-000000000008",
  prodRendangBesar: "30000000-0000-4000-8000-000000000009",
  // Provinces — id diturunkan dari kode BPS (lihat `provinceId()` di master.ts),
  // jadi hanya tiga wilayah operasi yang perlu disebut namanya di sini.
  provAceh: "a0000000-0000-4000-8000-000000000011",
  provSumut: "a0000000-0000-4000-8000-000000000012",
  provSumbar: "a0000000-0000-4000-8000-000000000013",
  // Outlets
  outletSumber: "40000000-0000-4000-8000-000000000001",
  outletMaju: "40000000-0000-4000-8000-000000000002",
  outletGrosir: "40000000-0000-4000-8000-000000000003",
  outletAmbun: "40000000-0000-4000-8000-000000000004",
  // Price codes (§4.6)
  priceGrosir: "b0000000-0000-4000-8000-000000000001",
  priceEceran: "b0000000-0000-4000-8000-000000000002",
  pricePromo: "b0000000-0000-4000-8000-000000000003",
  // Routes
  routeAceh: "50000000-0000-4000-8000-000000000001",
  /** Sengaja kosong & bebas trip — satu-satunya rute yang boleh dihapus (V006). */
  routeSumbar: "50000000-0000-4000-8000-000000000002",
  // Locations
  locWarehouse: "60000000-0000-4000-8000-000000000001",
  locVan: "60000000-0000-4000-8000-000000000002",
  /**
   * Lokasi transit cargo. WAJIB ada: `POST /cargo/shipments` memindahkan stok gudang →
   * lokasi bertipe `CARGO_IN_TRANSIT`, dan tanpa barisnya kiriman cargo tidak punya
   * tujuan sama sekali di mode mock.
   */
  locCargoTransit: "60000000-0000-4000-8000-000000000003",
  /**
   * Lokasi titip. Di backend lokasi seperti ini DIBUAT-atau-DITEMUKAN server dari
   * `titipPlace` saat dokumennya lahir — tempat penitipan tak pernah didaftarkan lebih
   * dulu. Yang di-seed di sini hanya satu yang sudah terlanjur dipakai fixture titip.
   */
  locTitipLoket: "60000000-0000-4000-8000-000000000004",
  // Trip
  tripAceh: "70000000-0000-4000-8000-000000000001",
  /**
   * Trip `PLANNED` di Rute Sumbar — sengaja ada supaya alur "muat van mengubah status
   * sendiri ke IN_PROGRESS" bisa dibuktikan di mode mock. Dengan satu trip yang sudah
   * berjalan saja, transisi itu tak pernah bisa dicoba.
   */
  tripSumbar: "70000000-0000-4000-8000-000000000002",
  // Muat van, cargo, top-up, titip, biaya (§6, §12)
  vanLoadingAceh: "71000000-0000-4000-8000-000000000001",
  cargoAceh: "74000000-0000-4000-8000-000000000001",
  /** Menunggu di kotak masuk gudang — bahan banner antrean. */
  topupPending: "76000000-0000-4000-8000-000000000001",
  /** Sudah ditolak beserta alasannya — membuktikan alasan tampil, bukan sekadar label. */
  topupRejected: "76000000-0000-4000-8000-000000000002",
  /** Terambil SEBAGIAN dan tetap OPEN — keadaan yang paling mudah salah dirender. */
  titipLoket: "78000000-0000-4000-8000-000000000001",
  expenseFuel: "7a000000-0000-4000-8000-000000000001",
  expenseFood: "7a000000-0000-4000-8000-000000000002",
  expenseLodging: "7a000000-0000-4000-8000-000000000003",
  // Invoices
  invA: "80000000-0000-4000-8000-000000000001",
  invB: "80000000-0000-4000-8000-000000000002",
  invC: "80000000-0000-4000-8000-000000000003",
  invD: "80000000-0000-4000-8000-000000000004",
  invE: "80000000-0000-4000-8000-000000000005",
  // Kunjungan sales (§7) + fotonya
  actSumberBaru: "c0000000-0000-4000-8000-000000000001",
  actSumberLama: "c0000000-0000-4000-8000-000000000002",
  actGrosir: "c0000000-0000-4000-8000-000000000003",
  actAmbunBatal: "c0000000-0000-4000-8000-000000000004",
  photoSumber1: "c1000000-0000-4000-8000-000000000001",
  photoSumber2: "c1000000-0000-4000-8000-000000000002",
  photoSumber3: "c1000000-0000-4000-8000-000000000003",
  // Notifications
  notifStock: "90000000-0000-4000-8000-000000000001",
  notifOutlet: "90000000-0000-4000-8000-000000000002",
  notifReceivable: "90000000-0000-4000-8000-000000000004",
  notifTopup: "90000000-0000-4000-8000-000000000005",
} as const;
