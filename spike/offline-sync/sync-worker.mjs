/**
 * SPIKE R-12 — Sync Worker (port dari rancangan PDD §11.3).
 *
 * Aturan yang divalidasi:
 *   - Flush SEKUENSIAL in-order (for…of, bukan Promise.all) — FR-OFFLINE-03.
 *   - Header X-Idempotency-Key diambil dari BARIS ANTREAN, bukan dibuat ulang
 *     saat retry — inilah jaminan 0 duplikat (FR-OFFLINE-04).
 *   - Gagal jaringan → retry (key sama). Gagal HTTP 4xx → FAILED, item
 *     berikutnya TETAP diproses (FR-OFFLINE-05).
 */
import { asc, eq } from 'drizzle-orm';
import { pendingSync } from './db.mjs';

const MAX_NETWORK_RETRY = 3;

export class SyncWorker {
  constructor(db, baseUrl) {
    this.db = db;
    this.baseUrl = baseUrl;
  }

  async tryFlush() {
    const items = this.db
      .select()
      .from(pendingSync)
      .where(eq(pendingSync.status, 'PENDING'))
      .orderBy(asc(pendingSync.createdAt), asc(pendingSync.id))
      .all();

    for (const item of items) {
      await this.pushOne(item); // sekuensial — urutan dokumen terjaga
    }
  }

  async pushOne(item) {
    this.db
      .update(pendingSync)
      .set({ status: 'SYNCING' })
      .where(eq(pendingSync.id, item.id))
      .run();

    let attempt = 0;
    // Retry HANYA untuk kegagalan jaringan; key TIDAK pernah berubah.
    while (true) {
      attempt += 1;
      let resp;
      try {
        resp = await fetch(this.baseUrl + item.endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'X-Idempotency-Key': item.idempotencyKey, // dari baris antrean
          },
          body: item.payloadJson,
        });
      } catch (netErr) {
        // Koneksi putus — kasus sinyal 1 bar. Server mungkin SUDAH memproses.
        if (attempt <= MAX_NETWORK_RETRY) {
          this.db
            .update(pendingSync)
            .set({ retryCount: attempt })
            .where(eq(pendingSync.id, item.id))
            .run();
          continue; // retry dengan KEY YANG SAMA
        }
        this.db
          .update(pendingSync)
          .set({ status: 'FAILED', errorMessage: `network: ${netErr.message}` })
          .where(eq(pendingSync.id, item.id))
          .run();
        return;
      }

      const body = await resp.json();

      if (resp.ok) {
        this.db
          .update(pendingSync)
          .set({
            status: 'SYNCED',
            remoteId: body.data.id,
            remoteDocNo: body.data.docNo,
            syncedAt: Date.now(),
          })
          .where(eq(pendingSync.id, item.id))
          .run();
        return;
      }

      // 4xx/5xx dengan respons — tolak permanen (mis. 422 STOCK_INSUFFICIENT)
      this.db
        .update(pendingSync)
        .set({ status: 'FAILED', errorMessage: body.message ?? `HTTP ${resp.status}` })
        .where(eq(pendingSync.id, item.id))
        .run();
      return; // FR-OFFLINE-05: item ini FAILED; antrean lanjut ke item berikutnya
    }
  }
}
