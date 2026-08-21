/**
 * Menerjemahkan kegagalan `safeParse` menjadi SATU kalimat Indonesia yang menyebut field
 * mana yang bermasalah.
 *
 * Sebelum ini setiap pemanggil melempar `parsed.error.issues[0]?.message` apa adanya,
 * sehingga sales yang lupa mengisi nama tempat membaca "Too small: expected string to have
 * >=1 characters" — berbahasa Inggris, dan tak menyebut isian mana yang dimaksud. Padahal
 * `issue.path` (`["titipPlace", "name"]`) selalu ada; yang hilang hanya penerjemahnya.
 *
 * Petanya diberikan PEMANGGIL, bukan disimpan di sini: nama field yang sama berarti hal
 * berbeda di tiap dokumen (`items.qty` = "jumlah dititipkan" pada penitipan, "jumlah
 * diterima" pada cargo), dan peta terpusat akan memaksa salah satunya memakai kalimat milik
 * yang lain.
 *
 * Murni dan bebas framework — tak mengimpor zod sekali pun. Bentuk issue-nya dideklarasikan
 * secara struktural di bawah supaya lapisan `core` tidak ikut terkunci ke versi zod, dan
 * supaya helper ini tetap bisa dipakai untuk sumber validasi lain.
 */

/**
 * Bagian `z.core.$ZodIssue` yang benar-benar dipakai. `code`/`origin` opsional: keduanya
 * hanya mempertajam kalimatnya, dan issue yang tak membawanya tetap dapat kalimat umum.
 */
export interface IssueValidasi {
  readonly path: readonly PropertyKey[];
  readonly code?: string;
  readonly origin?: string;
}

/** Path bertitik (`"titipPlace.name"`) → nama field dalam bahasa Indonesia. */
export type PetaLabelField = Readonly<Record<string, string>>;

/**
 * Kunci peta untuk sebuah path — **indeks larik DIBUANG**, sehingga `items.0.qty` dan
 * `items.7.qty` sama-sama jatuh ke entri `"items.qty"`.
 *
 * Nomor barisnya sengaja tidak ikut disebut di kalimat hasil: payload yang dikirim sudah
 * disaring layar (baris berjumlah nol tidak ikut), jadi indeks di payload bukan indeks yang
 * dilihat pengguna di daftar draf — menunjuk "baris 2" berarti menunjuk baris yang salah.
 */
function kunciPath(path: readonly PropertyKey[]): string {
  return path
    .map((bagian) => String(bagian))
    .filter((bagian) => !/^\d+$/.test(bagian))
    .join(".");
}

function keteranganIssue(issue: IssueValidasi): string {
  switch (issue.code) {
    case "too_small":
      // `origin` memisahkan tiga hal yang di zod berbagi satu kode: larik kosong, angka
      // yang tak melewati `positive()`, dan teks kosong.
      if (issue.origin === "array") return "belum ada isinya";
      if (issue.origin === "number") return "harus lebih besar dari 0";
      return "belum diisi";
    case "too_big":
      return issue.origin === "array" ? "terlalu banyak isinya" : "terlalu panjang";
    default:
      return "tidak sah";
  }
}

/**
 * Kalimat untuk issue PERTAMA yang path-nya dikenali peta; bila tak satu pun dikenali,
 * `fallback` yang dipakai.
 *
 * Dicari yang pertama DIKENALI, bukan sekadar issue pertama: satu payload cacat kerap
 * melahirkan beberapa issue sekaligus, dan menyerah hanya karena yang teratas kebetulan
 * field internal (`tripId`, `createdTz`) membuang keterangan yang sudah dipegang tentang
 * isian yang benar-benar diketik pengguna.
 */
export function pesanValidasi(
  issues: readonly IssueValidasi[],
  label: PetaLabelField,
  fallback: string,
): string {
  for (const issue of issues) {
    const nama = label[kunciPath(issue.path)];
    if (nama) return `${nama} ${keteranganIssue(issue)}.`;
  }
  return fallback;
}
