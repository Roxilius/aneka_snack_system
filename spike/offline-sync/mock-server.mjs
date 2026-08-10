/**
 * SPIKE R-12 — mock backend Spring Boot.
 *
 * Mensimulasikan POST /quotations sesuai API_CONTRACT:
 *   - Response envelope ApiResponse<T> { success, message, data, ... }.
 *   - Idempotency (FR-OFFLINE-04): key yang sudah ada → REPLAY respons
 *     tersimpan, TANPA insert kedua.
 *   - Skenario diatur lewat payload.simulate:
 *       'DROP_AFTER_INSERT'  → server memproses PENUH (insert + cache respons)
 *                              lalu memutus socket tanpa membalas — kasus
 *                              retry paling berbahaya di sinyal 1 bar.
 *       'STOCK_INSUFFICIENT' → 422, TIDAK insert (validasi stok gagal).
 */
import http from 'node:http';

export function createMockServer() {
  /** Dokumen yang benar-benar "ter-insert" — urutan tercatat. */
  const inserted = [];
  /** Cache idempotency: key → { status, body } */
  const idemCache = new Map();
  let seq = 0;
  /** key yang sudah pernah di-drop — drop hanya sekali per key */
  const dropped = new Set();

  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      if (req.method !== 'POST' || req.url !== '/quotations') {
        res.writeHead(404).end();
        return;
      }
      const key = req.headers['x-idempotency-key'];
      if (!key) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'X-Idempotency-Key wajib' }));
        return;
      }

      // FR-OFFLINE-04: key sudah ada → replay respons tersimpan, tanpa proses ulang
      if (idemCache.has(key)) {
        const cached = idemCache.get(key);
        res.writeHead(cached.status, {
          'content-type': 'application/json',
          'x-idempotent-replay': 'true',
        });
        res.end(JSON.stringify(cached.body));
        return;
      }

      const payload = JSON.parse(raw);

      if (payload.simulate === 'STOCK_INSUFFICIENT') {
        const body = {
          success: false,
          message: 'STOCK_INSUFFICIENT',
          errors: { productId: 'stok van tidak mencukupi' },
        };
        idemCache.set(key, { status: 422, body }); // 4xx pun di-cache (kontrak)
        res.writeHead(422, { 'content-type': 'application/json' });
        res.end(JSON.stringify(body));
        return;
      }

      // Proses "sukses": insert + generate doc_no
      seq += 1;
      const docNo = `SI-0726-${String(seq).padStart(6, '0')}`;
      const record = { id: `uuid-${seq}`, docNo, key, outlet: payload.outletId };
      inserted.push(record);
      const body = { success: true, message: 'created', data: { id: record.id, docNo } };
      idemCache.set(key, { status: 201, body });

      if (payload.simulate === 'DROP_AFTER_INSERT' && !dropped.has(key)) {
        // Insert SUDAH terjadi, respons SUDAH di-cache — tapi klien tidak
        // pernah menerimanya. Retry klien wajib memakai key yang sama.
        dropped.add(key);
        res.socket.destroy();
        return;
      }

      res.writeHead(201, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    });
  });

  return {
    server,
    inserted,
    listen: () =>
      new Promise((resolve) => {
        server.listen(0, '127.0.0.1', () =>
          resolve(`http://127.0.0.1:${server.address().port}`),
        );
      }),
    close: () => new Promise((r) => server.close(r)),
  };
}
