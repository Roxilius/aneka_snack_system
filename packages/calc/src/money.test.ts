import { describe, expect, it } from "vitest";
import { deltaRp, lineSubtotal, roundRp, sumRp } from "./money";

/**
 * Dasar seluruh matematika uang di kedua app. Alokasi FIFO, setoran trip, dan opname
 * semuanya berdiri di atas tiga fungsi ini, jadi pergeseran sekecil apa pun di sini
 * merambat ke setiap angka yang dilihat pengguna.
 *
 * Yang dikunci: hasilnya SELALU integer Rupiah, dan pembulatannya cocok dengan
 * `RoundingMode.HALF_UP` milik backend Java — supaya total klien dan server tidak
 * pernah selisih Rp1 yang mustahil ditelusuri.
 */

describe("roundRp", () => {
  it("mempertahankan integer apa adanya", () => {
    expect(roundRp(0)).toBe(0);
    expect(roundRp(15_000)).toBe(15_000);
  });

  it("membulatkan .5 KE ATAS — sama dengan HALF_UP di backend", () => {
    expect(roundRp(0.5)).toBe(1);
    expect(roundRp(1.5)).toBe(2);
    expect(roundRp(2500.5)).toBe(2501);
  });

  it("membulatkan ke bawah untuk pecahan di bawah setengah", () => {
    expect(roundRp(0.49)).toBe(0);
    expect(roundRp(1_234.4)).toBe(1_234);
  });

  it("selalu mengembalikan bilangan bulat", () => {
    for (const n of [0.1, 99.99, 12_345.678, 1e6 + 0.5]) {
      expect(Number.isInteger(roundRp(n))).toBe(true);
    }
  });

  /**
   * BATAS KONTRAK yang sengaja dipatok, bukan perilaku yang disukai: untuk nilai negatif
   * `Math.round` membulatkan MENDEKATI NOL (-0.5 → -0), sedangkan HALF_UP Java menjauhi
   * nol (-0.5 → -1). Uang di sistem ini selalu non-negatif (§8), jadi selisih itu tak
   * pernah tercapai — tapi bila kelak refund/kredit memasukkan nilai negatif, test inilah
   * yang harus gagal lebih dulu, bukan laporan keuangan.
   */
  it("nilai negatif BELUM setara HALF_UP — dikunci agar perbedaannya tak lolos diam-diam", () => {
    expect(roundRp(-0.5)).toBe(-0); // HALF_UP Java: -1
    expect(roundRp(-1.5)).toBe(-1); // HALF_UP Java: -2
  });
});

describe("lineSubtotal", () => {
  it("qty × harga satuan", () => {
    expect(lineSubtotal(3, 15_000)).toBe(45_000);
  });

  it("qty nol → nol", () => {
    expect(lineSubtotal(0, 15_000)).toBe(0);
  });

  it("hasil pecahan dibulatkan, tidak pernah bocor sebagai desimal", () => {
    expect(lineSubtotal(3, 3_333.4)).toBe(10_000);
    expect(Number.isInteger(lineSubtotal(7, 1_428.6))).toBe(true);
  });
});

describe("deltaRp", () => {
  it("harga khusus lebih murah → selisih negatif", () => {
    expect(deltaRp(13_500, 15_000)).toBe(-1_500);
  });

  it("harga khusus lebih mahal → selisih positif", () => {
    expect(deltaRp(16_000, 15_000)).toBe(1_000);
  });

  it("harga sama → 0, bukan -0 (agar `${delta}` tidak pernah mencetak \"-0\")", () => {
    expect(deltaRp(15_000, 15_000)).toBe(0);
    expect(Object.is(deltaRp(15_000, 15_000), -0)).toBe(false);
  });

  it("selalu integer — tak ada desimal yang bocor ke layar", () => {
    for (const [a, b] of [
      [12_500.4, 12_000],
      [10_000, 9_999.6],
    ] as const) {
      expect(Number.isInteger(deltaRp(a, b))).toBe(true);
    }
  });

  /**
   * Alasan fungsi sesederhana ini tetap tinggal di `calc`, bukan ditulis inline di kartu
   * harga outlet: conventions.md §1 melarang aritmetika uang ad-hoc di komponen. Nilainya
   * BERTANDA, jadi tipenya `number` dan bukan `Rupiah` — `rupiahSchema` menolak negatif.
   */
  it("bukan sekadar pengurangan mentah: hasilnya dibulatkan seperti langkah uang lain", () => {
    expect(deltaRp(1_000.5, 0)).toBe(1_001);
  });
});

describe("sumRp", () => {
  it("daftar kosong → 0, bukan NaN atau undefined", () => {
    expect(sumRp([])).toBe(0);
  });

  it("menjumlahkan seluruh nilai", () => {
    expect(sumRp([10_000, 25_000, 500])).toBe(35_500);
  });

  it("konsisten dengan penjumlahan subtotal baris", () => {
    const items = [
      { qty: 2, price: 12_500 },
      { qty: 5, price: 3_000 },
      { qty: 1, price: 47_000 },
    ];
    const total = sumRp(items.map((i) => lineSubtotal(i.qty, i.price)));
    expect(total).toBe(25_000 + 15_000 + 47_000);
  });
});
