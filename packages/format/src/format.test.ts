import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  formatCurrencyCompact,
  formatCurrencyDelta,
  formatDate,
  formatDateFull,
  formatDateTime,
  formatPercent,
  formatTime,
  groupDecimal,
  groupDigits,
  parseCurrency,
  parseDecimal,
} from "./index";

/**
 * Intl.NumberFormat("id-ID") menyisipkan NBSP (U+00A0) setelah "Rp", bukan spasi biasa.
 * Ditulis sebagai escape agar terbaca; sebelumnya karakter itu diketik langsung
 * sehingga tak terlihat di source dan regex-nya mustahil dibaca.
 */
const NBSP = /\u00a0/g;

describe("formatCurrency", () => {
  it("integer Rupiah tanpa desimal", () => {
    expect(formatCurrency(15000).replace(NBSP, " ")).toBe("Rp 15.000");
  });
  it("null → Rp 0", () => {
    expect(formatCurrency(null).replace(NBSP, " ")).toBe("Rp 0");
  });
});

describe("formatCurrencyCompact", () => {
  it("juta", () => expect(formatCurrencyCompact(18_400_000)).toBe("Rp 18,4 jt"));
  it("miliar", () => expect(formatCurrencyCompact(1_200_000_000)).toBe("Rp 1,2 m"));
});

describe("formatCurrencyDelta — selisih bertanda (§14.1 salesComparison)", () => {
  it("positif memakai bentuk ringkas, bukan angka penuh", () => {
    expect(formatCurrencyDelta(2_200_000)).toBe("+Rp 2,2 jt");
  });
  it("negatif tetap ringkas — inilah yang tidak bisa dilakukan formatCurrencyCompact sendiri", () => {
    expect(formatCurrencyDelta(-2_200_000)).toBe("-Rp 2,2 jt");
  });
  it("di bawah 1 juta jatuh ke format penuh", () => {
    expect(formatCurrencyDelta(-350_000).replace(NBSP, " ")).toBe("-Rp 350.000");
  });
  it("nol tidak bertanda", () => {
    expect(formatCurrencyDelta(0).replace(NBSP, " ")).toBe("Rp 0");
  });
});

describe("formatPercent", () => {
  it("bulat tanpa desimal", () => expect(formatPercent(8)).toBe("8%"));
  it("desimal memakai koma id-ID, maksimum 1 angka", () => {
    expect(formatPercent(8.42)).toBe("8,4%");
  });
  it("signed menambahkan + hanya untuk positif", () => {
    expect(formatPercent(8, { signed: true })).toBe("+8%");
    expect(formatPercent(0, { signed: true })).toBe("0%");
  });
  it("negatif tetap bertanda minus walau tanpa opsi signed", () => {
    expect(formatPercent(-3)).toBe("-3%");
    expect(formatPercent(-3, { signed: true })).toBe("-3%");
  });
});

describe("parseCurrency", () => {
  it("teks ber-grup → integer", () => expect(parseCurrency("1.000.000")).toBe(1000000));
});

describe("groupDecimal — topeng isian berat (kg)", () => {
  /**
   * Inilah alasan helper ini ada. `groupDigits` membuang semua non-digit, jadi "12,5"
   * jadi 125 — beratnya sepuluh kali lipat tanpa satu pun tanda bahwa ada yang salah.
   */
  it("mempertahankan pecahan, tidak seperti groupDigits", () => {
    expect(groupDecimal("12,5")).toBe("12,5");
    expect(groupDigits("12,5")).toBe("125");
  });

  it("huruf & simbol dibuang", () => {
    expect(groupDecimal("12abc,5!!")).toBe("12,5");
    expect(groupDecimal("kg")).toBe("");
  });

  /** Papan-ketik numerik ponsel mengirim titik; yang dibaca orang Indonesia koma. */
  it("titik dinormalkan jadi koma", () => {
    expect(groupDecimal("12.5")).toBe("12,5");
  });

  /**
   * "12," adalah keadaan SAH di tengah mengetik "12,5". Membuangnya membuat pemisah
   * desimal mustahil diketik sama sekali — setiap koma langsung hilang lagi.
   */
  it("pemisah di akhir dipertahankan selama mengetik", () => {
    expect(groupDecimal("12,")).toBe("12,");
  });

  it("pemisah di awal jadi 0,", () => {
    expect(groupDecimal(",5")).toBe("0,5");
  });

  it("pemisah kedua dan seterusnya dibuang", () => {
    expect(groupDecimal("1,2,3")).toBe("1,23");
  });
});

describe("parseDecimal", () => {
  it("teks ber-koma → number", () => expect(parseDecimal("12,5")).toBe(12.5));
  it("titik juga diterima", () => expect(parseDecimal("12.5")).toBe(12.5));

  /**
   * `null`, BUKAN 0: berat opsional pada packing list, dan "tidak ditimbang" berbeda
   * dari "0 kg" — menyamakannya membuat tarif ekspedisi dihitung dari berat nol.
   */
  it("kosong & tak masuk akal → null, bukan 0", () => {
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("   ")).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
    expect(parseDecimal(null)).toBeNull();
  });

  it("nol yang benar-benar diketik tetap 0", () => expect(parseDecimal("0")).toBe(0));
});

describe("formatDate — WIB (UTC→Asia/Jakarta)", () => {
  it("naif UTC ditafsir UTC lalu ditampilkan WIB", () => {
    // 2026-05-27T23:30:00Z → 28 Mei di WIB (UTC+7).
    expect(formatDate("2026-05-27T23:30:00")).toContain("28");
  });

  it("formatDateFull menyertakan nama hari dan bulan panjang", () => {
    // 2026-07-25T07:32:00Z = Sabtu 25 Juli 2026, 14:32 WIB.
    expect(formatDateFull("2026-07-25T07:32:00")).toBe("Sabtu, 25 Juli 2026");
  });

  /*
   * Kolom DATE backend (`plannedStartDate`, `dueDate`, `spentAt`) datang TANPA jam.
   *
   * Test ini lolos di Node bahkan sebelum perbaikannya, dan itu justru inti catatannya:
   * V8 memaafkan "2026-07-25Z" hasil penempelan "Z" yang naif, sedangkan **Hermes**
   * mengembalikan `Invalid Date` — sehingga bug ini hanya terlihat di perangkat dan
   * mustahil ditangkap suite yang berjalan di Node. Yang dijaga di sini adalah bentuk
   * masukannya tetap diuji; yang menjaga penguraiannya adalah cabang date-only di
   * `toUtcDate`. JANGAN sederhanakan cabang itu kembali menjadi `iso + "Z"`.
   */
  it("tanggal-saja (tanpa jam) tetap terurai — bukan Invalid Date", () => {
    expect(formatDate("2026-07-25")).toBe("25 Jul 2026");
    expect(formatDateFull("2026-07-25")).toBe("Sabtu, 25 Juli 2026");
  });
});

/**
 * Zona pembuatan dokumen. Momen UTC-nya SATU dan tidak berubah; yang berbeda hanya
 * jam dinding yang dilihat pembuatnya. Sebelum ini seluruh waktu dipaku ke WIB,
 * sehingga dokumen yang dibuat sales di WITA/WIT tampil 1-2 jam meleset dari struk
 * yang dicetak perangkatnya sendiri.
 */
describe("argumen tz — waktu dokumen ditampilkan pada zona pembuatannya", () => {
  // 2026-08-12T14:54:45Z — satu momen, tiga jam dinding.
  const iso = "2026-08-12T14:54:45";

  it("tanpa tz berperilaku PERSIS seperti sebelumnya: WIB, tanpa label", () => {
    // Jaring anti-regresi untuk layar non-dokumen (categories/users/notifications):
    // menambah label di sana bukan bagian dari perbaikan ini.
    expect(formatDateTime(iso)).toBe("12 Agu 2026, 21.54");
    expect(formatTime(iso)).toBe("21.54");
  });

  it("zona Indonesia memberi label WIB/WITA/WIT dari id IANA-nya sendiri", () => {
    expect(formatDateTime(iso, "Asia/Jakarta")).toBe("12 Agu 2026, 21.54 WIB");
    expect(formatDateTime(iso, "Asia/Makassar")).toBe("12 Agu 2026, 22.54 WITA");
    expect(formatDateTime(iso, "Asia/Jayapura")).toBe("12 Agu 2026, 23.54 WIT");
  });

  it("zona asing menurun ke offset numerik — jamnya tetap benar", () => {
    // Backend sengaja TIDAK membatasi ke empat zona Indonesia (perangkat sales yang
    // salah-setel tetap konsisten dengan struknya). Penurunan label ini karenanya
    // perilaku yang dipilih, bukan kecelakaan — dikunci agar tidak berubah diam-diam
    // saat versi ICU/Node naik.
    expect(formatDateTime(iso, "Asia/Kuala_Lumpur")).toBe("12 Agu 2026, 22.54 GMT+8");
  });

  it("formatTime ikut berlabel; formatDate/formatDateFull tidak", () => {
    expect(formatTime(iso, "Asia/Makassar")).toBe("22.54 WITA");
    // Label pada teks tanpa jam terbaca ganjil ("12 Agu 2026 WITA").
    expect(formatDate(iso, "Asia/Makassar")).toBe("12 Agu 2026");
  });

  it("INTI T-12: zona bisa memindahkan TANGGAL, bukan cuma jam", () => {
    // 2026-08-12T16:30:00Z masih 12 Agu di WIB (23.30) tapi sudah 13 Agu di WIT
    // (01.30). Dokumen yang dibuat sales Papua menjelang tengah malam akan tercatat
    // di HARI yang salah bila zonanya diabaikan — bukan sekadar jam yang meleset.
    const nearMidnight = "2026-08-12T16:30:00";
    expect(formatDate(nearMidnight, "Asia/Jakarta")).toBe("12 Agu 2026");
    expect(formatDate(nearMidnight, "Asia/Jayapura")).toBe("13 Agu 2026");
    expect(formatDateFull(nearMidnight, "Asia/Jayapura")).toBe("Kamis, 13 Agustus 2026");
  });
});
