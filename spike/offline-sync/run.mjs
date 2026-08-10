/**
 * SPIKE R-12 — skenario end-to-end.
 *
 * 4 transaksi dibuat "offline" (masuk antrean), lalu worker flush:
 *   A. quotation normal            → SYNCED
 *   B. quotation, koneksi PUTUS setelah server insert (sebelum respons)
 *      → retry key sama → replay cache → SYNCED, insert server TETAP 1
 *   C. quotation, stok kurang      → 422 → FAILED, antrean lanjut
 *   D. quotation normal            → SYNCED (bukti antrean tidak macet)
 *
 * Bukti kelulusan (Tujuan Penelitian #11):
 *   1. Urutan insert di server = urutan antrean (A, B, D).
 *   2. B ter-insert TEPAT SEKALI meski koneksi putus + retry → 0 duplikat.
 *   3. C berstatus FAILED dengan pesan error; D tetap SYNCED.
 *   4. Semua SYNCED punya remote_doc_no.
 *
 * Jalankan: node run.mjs
 */
import { randomUUID } from 'node:crypto';
import { openDb, pendingSync } from './db.mjs';
import { createMockServer } from './mock-server.mjs';
import { SyncWorker } from './sync-worker.mjs';

const db = openDb();
const mock = createMockServer();
const baseUrl = await mock.listen();

/** Simulasi sales membuat transaksi saat OFFLINE. */
function enqueue(label, payload) {
  db.insert(pendingSync)
    .values({
      idempotencyKey: randomUUID(), // UUID v4 — FR-OFFLINE-02
      entityType: 'quotation',
      endpoint: '/quotations',
      payloadJson: JSON.stringify(payload),
      createdAt: Date.now(),
    })
    .run();
  console.log(`  [antre] ${label}: ${payload.outletId}${payload.simulate ? ` (simulate: ${payload.simulate})` : ''}`);
}

console.log('\n=== FASE OFFLINE — 4 transaksi masuk antrean ===');
enqueue('A', { outletId: 'outlet-A', items: [{ productId: 'KSB-100G', qty: 12 }] });
enqueue('B', { outletId: 'outlet-B', items: [{ productId: 'KKL-100G', qty: 24 }], simulate: 'DROP_AFTER_INSERT' });
enqueue('C', { outletId: 'outlet-C', items: [{ productId: 'RDK-100G', qty: 999 }], simulate: 'STOCK_INSUFFICIENT' });
enqueue('D', { outletId: 'outlet-D', items: [{ productId: 'KSB-100G', qty: 6 }] });

console.log('\n=== FASE ONLINE — sync worker flush ===');
const worker = new SyncWorker(db, baseUrl);
await worker.tryFlush();
await mock.close();

// ---------- VERIFIKASI ----------
const rows = db.select().from(pendingSync).all();
const byOutlet = Object.fromEntries(rows.map((r) => [JSON.parse(r.payloadJson).outletId, r]));

console.log('\n=== KEADAAN AKHIR ANTREAN ===');
for (const r of rows) {
  const o = JSON.parse(r.payloadJson).outletId;
  console.log(
    `  ${o}: ${r.status.padEnd(6)} retry=${r.retryCount} doc=${r.remoteDocNo ?? '-'} err=${r.errorMessage ?? '-'}`,
  );
}
console.log('\n=== INSERT DI SERVER (urutan nyata) ===');
for (const rec of mock.inserted) console.log(`  ${rec.docNo} <- ${rec.outlet}`);

const serverOrder = mock.inserted.map((r) => r.outlet);
const insertCountB = mock.inserted.filter((r) => r.outlet === 'outlet-B').length;

const checks = [
  ['A SYNCED + doc_no terisi', byOutlet['outlet-A'].status === 'SYNCED' && !!byOutlet['outlet-A'].remoteDocNo],
  ['B SYNCED meski koneksi putus', byOutlet['outlet-B'].status === 'SYNCED' && !!byOutlet['outlet-B'].remoteDocNo],
  ['B retry terjadi (>=1)', byOutlet['outlet-B'].retryCount >= 1],
  ['B ter-insert TEPAT 1x di server — 0 duplikat', insertCountB === 1],
  ['C FAILED dengan pesan STOCK_INSUFFICIENT', byOutlet['outlet-C'].status === 'FAILED' && byOutlet['outlet-C'].errorMessage === 'STOCK_INSUFFICIENT'],
  ['C tidak ter-insert di server', !serverOrder.includes('outlet-C')],
  ['D SYNCED — antrean lanjut setelah FAILED', byOutlet['outlet-D'].status === 'SYNCED'],
  ['Urutan server = urutan antrean (A,B,D)', JSON.stringify(serverOrder) === JSON.stringify(['outlet-A', 'outlet-B', 'outlet-D'])],
];

let anyFailure = false;
console.log('\n=== VERIFIKASI ===');
for (const [label, ok] of checks) {
  console.log(`  ${ok ? '[OK]   ' : '[GAGAL]'} ${label}`);
  if (!ok) anyFailure = true;
}

console.log('\n' + '='.repeat(56));
console.log(anyFailure ? '  HASIL SPIKE: ADA YANG GAGAL' : '  HASIL SPIKE: SEMUA VERIFIKASI LULUS — 0 DUPLIKAT');
console.log('='.repeat(56) + '\n');
// Jangan process.exit(): di Windows, keluar paksa saat handle better-sqlite3
// masih terbuka memicu assertion libuv. Biarkan proses berakhir alami.
process.exitCode = anyFailure ? 1 : 0;
