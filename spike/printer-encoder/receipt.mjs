/**
 * SPIKE R-11 — Lapis A: Encoder struk ESC/POS
 *
 * Tujuan: membuktikan bahwa @point-of-sale/receipt-printer-encoder dapat
 * menghasilkan byte ESC/POS untuk struk Aneka Snack Minang pada ketiga
 * ukuran kertas (58/72/80 mm), TANPA perangkat keras.
 *
 * Ini memvalidasi rancangan PDD §12.2 sebelum ada printer.
 */
import ReceiptPrinterEncoder from '@point-of-sale/receipt-printer-encoder';

/**
 * Profil kertas — TEMUAN SPIKE.
 *
 * Pustaka hanya menerima columns ∈ {32, 35, 42, 44, 48}; nilai 40 DITOLAK
 * dengan error. Basis data 33 model printer bawaan pustaka hanya mengenal
 * media.width 58 dan 80 mm — tidak ada 72 mm sama sekali:
 *
 *   203 dpi × 80 mm → 48 kolom  (14 model, mis. Epson TM-T88/m30, Citizen)
 *   180 dpi × 80 mm → 42 kolom  (13 model, mis. Bixolon SRP-350)
 *   203 dpi × 58 mm → 32 kolom  ( 6 model, mis. Epson TM-P20II portabel)
 *
 * Jadi lebar kolom ditentukan oleh (lebar kertas × DPI × font), bukan oleh
 * lebar kertas semata. Lihat spike/README.md.
 */
export const PAPER = {
  '58mm': { columns: 32, note: '58 mm, Font A — printer portabel (203 dpi)' },
  '80mm-180dpi': { columns: 42, note: '80 mm, Font A, 180 dpi — mis. Bixolon SRP-350' },
  '80mm-203dpi': { columns: 48, note: '80 mm, Font A, 203 dpi — mis. Epson TM-T88' },
};

const formatRupiah = (n) => n.toLocaleString('id-ID');

const formatDate = (d) =>
  new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);

/**
 * Menyusun byte ESC/POS untuk satu receipt.
 * @param {object} receipt
 * @param {keyof typeof PAPER} profile
 * @returns {Uint8Array}
 */
export function encodeReceipt(receipt, profile) {
  const cols = PAPER[profile].columns;

  const enc = new ReceiptPrinterEncoder({
    language: 'esc-pos',
    columns: cols,
  });

  // Lebar kolom nominal: 11 char cukup untuk "Rp 1.234.567"
  const amountWidth = 12;
  const labelWidth = cols - amountWidth - 1;

  enc
    .initialize()
    .align('center')
    .bold(true)
    .line(receipt.umkmName) // FR-SET-03: dari system_settings
    .bold(false)
    .line(receipt.umkmAddress)
    .align('left')
    .rule();

  enc
    .line(`No    : ${receipt.docNo}`)
    .line(`Tgl   : ${formatDate(receipt.issuedAt)}`)
    .line(`Kasir : ${receipt.salesName}`)
    .line(`Outlet: ${receipt.outletName ?? 'Walk-in'}`)
    .rule();

  // Item — table() menangani wrap & rata kanan
  enc.table(
    [
      { width: labelWidth, marginRight: 1, align: 'left' },
      { width: amountWidth, align: 'right' },
    ],
    receipt.items.map((it) => [
      `${it.productName}\n  ${it.qty} x ${formatRupiah(it.unitPrice)}`,
      formatRupiah(it.qty * it.unitPrice),
    ]),
  );

  enc.rule();

  const totals = [['TOTAL', formatRupiah(receipt.totalAmount)]];
  if (receipt.cashAmount > 0) totals.push(['Tunai', formatRupiah(receipt.cashAmount)]);
  if (receipt.transferAmount > 0) totals.push(['Transfer', formatRupiah(receipt.transferAmount)]);

  enc.table(
    [
      { width: labelWidth, marginRight: 1, align: 'left' },
      { width: amountWidth, align: 'right' },
    ],
    totals,
  );

  enc.newline(1).align('center').line('Terima kasih').newline(2).cut();

  return enc.encode();
}

/** Contoh data — produk asli dari seed DB_SCHEMA §9 */
export const SAMPLE_RECEIPT = {
  umkmName: 'ANEKA SNACK MINANG',
  umkmAddress: 'Kota Padang Panjang, Sumatera Barat',
  docNo: 'OR-0726-000123',
  issuedAt: new Date('2026-07-15T10:30:00'),
  salesName: 'Fajri',
  outletName: 'Toko Sumber Rejeki',
  items: [
    { productName: 'Keripik Sanjai Balado 100g', qty: 12, unitPrice: 12000 },
    { productName: 'Karak Kaliang 100g', qty: 24, unitPrice: 10000 },
    { productName: 'Rendang Kering 100g', qty: 6, unitPrice: 25000 },
  ],
  totalAmount: 12 * 12000 + 24 * 10000 + 6 * 25000,
  cashAmount: 300000,
  transferAmount: 234000,
};
