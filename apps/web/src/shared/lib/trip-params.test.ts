import { describe, expect, it } from "vitest";
import {
  buildTripsHref,
  canCloseTrip,
  canLoadVan,
  EMPTY_TRIP_QUERY,
  loadVanLabel,
  parseTripQuery,
  statusParam,
  tripDetailHref,
  vanLoadingHref,
} from "./trip-params";

describe("parseTripQuery", () => {
  it("searchParams kosong → query baku, tab Semua", () => {
    expect(parseTripQuery({})).toEqual(EMPTY_TRIP_QUERY);
  });

  /**
   * URL salah ketik lebih baik menampilkan SEMUA daripada daftar kosong: daftar kosong
   * terbaca sebagai "belum ada trip" dan mengundang owner membuat trip yang sudah ada.
   */
  it("status tak dikenal jatuh ke Semua, bukan daftar kosong", () => {
    expect(parseTripQuery({ status: "BERJALAN" }).status).toBe("all");
  });

  it("status backend dipetakan ke tab layar", () => {
    expect(parseTripQuery({ status: "PLANNED" }).status).toBe("planned");
    expect(parseTripQuery({ status: "IN_PROGRESS" }).status).toBe("in_progress");
    expect(parseTripQuery({ status: "CLOSED" }).status).toBe("closed");
  });

  /** Kunci yang muncul dua kali di URL memberi array — ambil yang pertama, jangan crash. */
  it("nilai array mengambil elemen pertama", () => {
    expect(parseTripQuery({ salesUserId: ["a", "b"] }).salesUserId).toBe("a");
  });

  it("page negatif / bukan angka jatuh ke 0", () => {
    expect(parseTripQuery({ page: "-3" }).page).toBe(0);
    expect(parseTripQuery({ page: "dua" }).page).toBe(0);
    expect(parseTripQuery({ page: "2" }).page).toBe(2);
  });

  it("spasi di sekeliling nilai dibuang", () => {
    expect(parseTripQuery({ salesUserId: "  abc  " }).salesUserId).toBe("abc");
  });
});

describe("statusParam", () => {
  it("Semua TIDAK mengirim filter apa pun", () => {
    expect(statusParam("all")).toBeUndefined();
  });

  it("tab lain dipetakan ke nilai enum backend", () => {
    expect(statusParam("planned")).toBe("PLANNED");
    expect(statusParam("in_progress")).toBe("IN_PROGRESS");
    expect(statusParam("closed")).toBe("CLOSED");
  });
});

describe("buildTripsHref", () => {
  it("status SELALU ditulis, termasuk Semua", () => {
    expect(buildTripsHref(EMPTY_TRIP_QUERY)).toBe("/owner/trips?status=ALL");
    expect(buildTripsHref(EMPTY_TRIP_QUERY, { status: "all" })).toBe("/owner/trips?status=ALL");
  });

  /**
   * REGRESI 26 Agu 2026 — tab "Semua" di layar gudang MUSTAHIL dipilih.
   *
   * Dulu `all` dikecualikan dari URL, jadi href tab itu menjadi `/warehouse/trips` polos.
   * Layar gudang membacanya kembali dengan fallback-nya sendiri (`planned`), sehingga
   * mengeklik "Semua" mendarat di tab yang sedang aktif. Yang terlihat pengguna bukan tab
   * yang tak berpindah, melainkan daftar yang tetap kosong — dan itu terbaca sebagai data
   * yang hilang, bukan sebagai tab yang salah.
   *
   * Diuji sebagai PERJALANAN BOLAK-BALIK (rakit href → parse ulang), sebab yang rusak
   * bukan salah satu fungsinya melainkan kesepakatan di antara keduanya.
   */
  it("tab Semua selamat melewati URL walau layar berbaku lain", () => {
    const href = buildTripsHref(EMPTY_TRIP_QUERY, { status: "all" }, "/warehouse/trips");
    const sp = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(parseTripQuery(sp, "planned").status).toBe("all");
  });

  it("setiap tab selamat melewati URL, apa pun baku layarnya", () => {
    for (const tab of ["all", "planned", "in_progress", "closed"] as const) {
      const href = buildTripsHref(EMPTY_TRIP_QUERY, { status: tab }, "/warehouse/trips");
      const sp = Object.fromEntries(new URL(href, "http://x").searchParams);
      expect(parseTripQuery(sp, "planned").status).toBe(tab);
      expect(parseTripQuery(sp, "all").status).toBe(tab);
    }
  });

  /**
   * Berpindah filter saat berada di halaman 3 hampir selalu menghasilkan daftar kosong,
   * yang terbaca sebagai "tidak ada trip" alih-alih "halaman 3 dari hasil baru tak ada".
   */
  it("mengubah filter me-RESET halaman ke 0", () => {
    const query = { ...EMPTY_TRIP_QUERY, page: 3 };
    expect(buildTripsHref(query, { status: "closed" })).toBe("/owner/trips?status=CLOSED");
  });

  /**
   * `ALL` adalah kosakata URL, BUKAN status backend. Kalau ia bocor ke `statusParam`,
   * `GET /trips?status=ALL` akan ditolak server sebagai enum tak dikenal — dan tab yang
   * paling sering dibuka owner justru yang gagal.
   */
  it("ALL tidak pernah ikut ke penyaring backend", () => {
    expect(statusParam(parseTripQuery({ status: "ALL" }).status)).toBeUndefined();
  });

  it("berpindah halaman TIDAK me-reset filter", () => {
    const query = { salesUserId: "u1", status: "in_progress" as const, page: 0 };
    expect(buildTripsHref(query, { page: 2 })).toBe(
      "/owner/trips?salesUserId=u1&status=IN_PROGRESS&page=2",
    );
  });

  it("pathname bisa diganti — layar gudang memakai daftar yang sama", () => {
    expect(buildTripsHref(EMPTY_TRIP_QUERY, { status: "planned" }, "/warehouse/trips")).toBe(
      "/warehouse/trips?status=PLANNED",
    );
  });
});

describe("canCloseTrip", () => {
  /**
   * Aksi yang PASTI ditolak server tidak ditawarkan (pola `owner/outlets`). Trip
   * `CLOSED` akan dijawab 422 `TRIP_NOT_ACTIVE`, dan `PLANNED` belum punya apa pun
   * untuk direkonsiliasi.
   */
  it("hanya trip BERJALAN yang boleh ditutup", () => {
    expect(canCloseTrip("IN_PROGRESS")).toBe(true);
    expect(canCloseTrip("PLANNED")).toBe(false);
    expect(canCloseTrip("CLOSED")).toBe(false);
  });
});

describe("canLoadVan", () => {
  /**
   * `PLANNED` justru keadaan yang PALING lazim: memuat vannya itulah yang menaikkan
   * trip ke `IN_PROGRESS`. Melarangnya di sana akan mengunci alurnya sejak langkah
   * pertama.
   */
  it("boleh pada trip direncanakan MAUPUN berjalan", () => {
    expect(canLoadVan("PLANNED")).toBe(true);
    expect(canLoadVan("IN_PROGRESS")).toBe(true);
  });

  /**
   * Sejajar dengan backend, yang juga HANYA menolak `CLOSED`
   * (`VanLoadingServiceImpl.create`). Kedua sisi harus sepakat: gate yang lebih ketat
   * dari server menyembunyikan alur yang sah, gate yang lebih longgar menawarkan tombol
   * yang pasti gagal.
   */
  it("tidak boleh pada trip yang sudah selesai", () => {
    expect(canLoadVan("CLOSED")).toBe(false);
  });
});

describe("loadVanLabel", () => {
  /**
   * Pada trip berjalan, muat van MENAMBAH di atas muatan yang sudah ada — bukan mengisi
   * dari nol. Satu label untuk keduanya membuat penambahan terbaca seperti pemuatan awal,
   * dan itulah yang membuat "kok masih bisa muat padahal sudah berjalan?" terasa seperti
   * kerusakan.
   */
  it("membedakan muat awal dari muat susulan", () => {
    expect(loadVanLabel("PLANNED")).toBe("Muat van");
    expect(loadVanLabel("IN_PROGRESS")).toBe("Muat susulan");
  });
});

describe("tautan", () => {
  it("detail trip menunjuk halaman owner", () => {
    expect(tripDetailHref("t1")).toBe("/owner/trips/t1");
  });

  /** Muat van adalah layar GUDANG meski dicapai dari konteks trip yang sama. */
  it("muat van menunjuk layar gudang, bukan owner", () => {
    expect(vanLoadingHref("t1")).toBe("/warehouse/trips/t1/van-loadings");
  });
});
