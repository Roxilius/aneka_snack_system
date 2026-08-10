/**
 * SPIKE R-11 — Lapis A: runner & verifikator.
 *
 * Menjalankan encoder untuk ketiga profil kertas, lalu:
 *   1. Memverifikasi byte ESC/POS yang dihasilkan (perintah kontrol).
 *   2. Merender pratinjau teks agar layout kolom dapat dinilai tanpa printer.
 *   3. Memeriksa tidak ada baris yang melebihi lebar kertas.
 *
 * Catatan dekoder (temuan spike):
 *   - Pustaka mengakhiri baris dengan LF CR (0x0A 0x0D) — CR harus dibuang.
 *   - Pustaka mengirim FS . (0x1C 0x2E, batal mode Kanji) — perintah 2 byte.
 *   - Perataan tengah dilakukan lewat PADDING SPASI, bukan ESC a — karena itu
 *     tidak ada cek "ESC a"; keberadaan padding terlihat di pratinjau.
 *
 * Jalankan: node run.mjs
 */
import { encodeReceipt, SAMPLE_RECEIPT, PAPER } from './receipt.mjs';

const ESC = 0x1b;
const GS = 0x1d;
const FS = 0x1c;

/** Ubah byte jadi baris teks + daftar perintah kontrol yang ditemukan. */
function decode(bytes) {
  const lines = [];
  const commands = [];
  let current = '';
  let i = 0;

  while (i < bytes.length) {
    const b = bytes[i];

    if (b === ESC || b === GS) {
      const name = b === ESC ? 'ESC' : 'GS';
      const chr = String.fromCharCode(bytes[i + 1]);
      // Panjang total perintah (prefix + huruf + argumen) yang dipakai pustaka
      let len = 3;
      if (b === ESC && chr === '@') len = 2; // initialize
      else if (b === GS && chr === 'V') len = 4; // cut (GS V m n)
      commands.push(
        `${name} ${chr} ${Array.from(bytes.slice(i + 2, i + len)).join(' ')}`.trim(),
      );
      i += len;
      continue;
    }

    if (b === FS) {
      // FS . = batal mode Kanji — perintah 2 byte, tanpa argumen
      commands.push(`FS ${String.fromCharCode(bytes[i + 1])}`);
      i += 2;
      continue;
    }

    if (b === 0x0a) {
      lines.push(current);
      current = '';
      i++;
      continue;
    }

    if (b === 0x0d) {
      // CR pasangan LF CR — bukan konten
      i++;
      continue;
    }

    current += String.fromCharCode(b);
    i++;
  }
  if (current) lines.push(current);
  return { lines, commands };
}

let anyFailure = false;

for (const [profile, { columns: cols, note }] of Object.entries(PAPER)) {
  const bytes = encodeReceipt(SAMPLE_RECEIPT, profile);
  const { lines, commands } = decode(bytes);

  console.log('\n' + '='.repeat(cols + 4));
  console.log(`  ${profile} — ${cols} kolom — ${bytes.length} byte`);
  console.log(`  (${note})`);
  console.log('='.repeat(cols + 4));
  console.log('+' + '-'.repeat(cols + 2) + '+');
  for (const l of lines) {
    console.log('| ' + l.padEnd(cols, ' ') + ' |');
  }
  console.log('+' + '-'.repeat(cols + 2) + '+');

  // --- Verifikasi ---
  const tooWide = lines.filter((l) => l.length > cols);
  const hasInit = commands.some((c) => c.startsWith('ESC @'));
  const hasCut = commands.some((c) => c.startsWith('GS V'));
  const hasBold = commands.some((c) => c.startsWith('ESC E'));
  const isUint8 = bytes instanceof Uint8Array;
  // Judul harus rata tengah via padding: baris pertama non-kosong diawali spasi
  const title = lines.find((l) => l.trim().length > 0) ?? '';
  const centered = title.startsWith(' ') && title.includes('ANEKA SNACK MINANG');

  const checks = [
    ['encode() mengembalikan Uint8Array', isUint8],
    ['ada perintah initialize (ESC @)', hasInit],
    ['ada perintah bold (ESC E)', hasBold],
    ['ada perintah cut (GS V)', hasCut],
    ['judul rata tengah via padding spasi', centered],
    [`tidak ada baris > ${cols} kolom`, tooWide.length === 0],
  ];

  console.log('\n  Verifikasi:');
  for (const [label, ok] of checks) {
    console.log(`    ${ok ? '[OK]   ' : '[GAGAL]'} ${label}`);
    if (!ok) anyFailure = true;
  }
  if (tooWide.length) {
    for (const l of tooWide) console.log(`      -> ${l.length} kolom: "${l}"`);
  }
  console.log(`    Perintah kontrol: ${[...new Set(commands)].join(' | ')}`);
}

console.log('\n' + '='.repeat(52));
console.log(anyFailure ? '  HASIL SPIKE: ADA YANG GAGAL' : '  HASIL SPIKE: SEMUA VERIFIKASI LULUS');
console.log('='.repeat(52) + '\n');
process.exit(anyFailure ? 1 : 0);
