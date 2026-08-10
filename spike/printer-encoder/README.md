# Spike R-11 — Thermal Printer ESC/POS (Lapis A: Encoder)

**Status: LULUS** — dijalankan 15 Juli 2026, `node run.mjs` → exit 0, ketiga profil kertas terverifikasi.

## Pertanyaan risiko yang dijawab

[PRD §15 R-11](../../../docs/PRD.md): pustaka pembungkus printer di React Native tidak terpelihara
(`react-native-bluetooth-escpos-printer` mandek di v0.0.5 sejak Jan 2019; `react-native-thermal-receipt-printer`
berhenti di RC sejak Des 2023). Mitigasi yang dirancang: susun byte ESC/POS sendiri via
`@point-of-sale/receipt-printer-encoder`, kirim via `react-native-ble-plx`.
**Spike ini membuktikan bagian encoder-nya** — tanpa perangkat keras.

## Cara menjalankan

```bash
npm install
node run.mjs        # exit 0 = semua verifikasi lulus
```

`receipt.mjs` = encoder struk Aneka Snack (port dari rancangan [PDD §12.2](../../../docs/PDD.md));
`run.mjs` = dekoder ESC/POS + verifikator yang merender pratinjau struk di terminal.

## Temuan

1. **Tidak ada kertas 72 mm.** Pustaka menolak `columns: 40` dengan error — hanya menerima
   **32 / 35 / 42 / 44 / 48**. Basis data 33 model printer bawaannya hanya mengenal `media.width`
   58 dan 80 mm. "72 mm" pada dokumen v1.0 kemungkinan salah kaprah **lebar cetak** kertas 80 mm
   (area cetak ±72 mm). Lebar kolom nyata ditentukan (lebar kertas × DPI × font):

   | Profil | Kolom (Font A) | Contoh printer |
   |---|---|---|
   | 58 mm, 203 dpi | **32** | Epson TM-P20II (portabel) |
   | 80 mm, 180 dpi | **42** | Bixolon SRP-350 |
   | 80 mm, 203 dpi | **48** | Epson TM-T88/m30, Citizen CT-S310II |

   → PRD FR-PRINT-02 & Tujuan Penelitian #12 dikoreksi menjadi "58/80 mm (32/42/48 kolom)".

2. **`table()` bawaan menangani layout kolom** — nama produk panjang di-*wrap*, nominal rata kanan,
   tanpa padding string manual. Terbukti di ketiga lebar.

3. **Detail protokol** (penting bagi siapa pun yang menulis dekoder/pengirim):
   - Baris diakhiri `LF CR` (0x0A 0x0D), bukan `LF` saja.
   - Pustaka mengirim `FS .` (0x1C 0x2E — batal mode Kanji) setelah initialize.
   - **Perataan tengah dilakukan via padding spasi, bukan `ESC a`** — aman untuk printer murah
     yang implementasi `ESC a`-nya buruk.
   - `encode()` mengembalikan `Uint8Array` siap kirim; garis pemisah memakai byte 0xC4
     (karakter garis pada code page printer — tampak sebagai `Ä` di terminal, normal).
   - Urutan perintah teramati: `ESC @`, `FS .`, `ESC M 0` (font A), `ESC E` (bold), `ESC t 0`
     (code page), `GS V 0` (cut).

4. **Opsi `printerModel`** (mis. `'epson-tm-t88vi'`, `'bixolon-srp350'`) mengonfigurasi kolom,
   code page, dan image mode otomatis — dipakai nanti setelah merek printer pasti (saat UAT).

## Vonis untuk R-11

Sisi **encoder terbukti bekerja tanpa bergantung pustaka pembungkus mana pun** — separuh mitigasi
R-11 tervalidasi. Likelihood R-11 dapat diturunkan setelah Lapis B/C ikut lulus.

## Yang belum dibuktikan (butuh perangkat)

| Lapis | Butuh | Isi |
|---|---|---|
| B — transport BLE | HP Android fisik (BLE tidak andal di emulator) | Expo Dev Client + `react-native-ble-plx`: pindai, sambung, temukan characteristic tulis, kirim `Uint8Array` per chunk (umumnya ≤ 20–512 byte per write, tergantung MTU) |
| C — cetak nyata | HP + printer thermal | Struk tercetak benar: garis, bold, cut; uji ketiga profil |

**Kriteria pembelian printer** (agar Lapis C tidak terjebak): mendukung **ESC/POS** (bukan hanya
CPCL/TSPL), **Bluetooth** (BLE lebih disukai; SPP-only butuh jalur lain), lebar **58 mm portabel**
untuk di van — atau 80 mm 203 dpi bila untuk pangkalan. Merek yang ada di basis data pustaka
(Epson/Bixolon/Citizen/Star) memudahkan `printerModel`, tapi generik ESC/POS pun jalan dengan
`columns` manual.

## Nasib kode ini

Spike = kode sekali pakai; folder ini **tidak** menjadi bagian sistem. Saat Construction,
logika `receipt.mjs` di-*port* ke `apps/mobile/src/printer/receipt-encoder.ts` (lihat PDD §12.2),
lalu folder spike diarsipkan.
