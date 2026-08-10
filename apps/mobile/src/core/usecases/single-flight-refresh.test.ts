import { describe, expect, it, vi } from "vitest";
import { createSingleFlightRefresh } from "./single-flight-refresh";
import type { AuthRefreshPort } from "../ports";

/** Promise yang bisa diselesaikan manual — untuk mengendalikan waktu secara tepat. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Port palsu: tiap panggilan `tryRefresh` mengambil deferred berikutnya dari antrian. */
function fakeAuth(queue: Promise<boolean>[]) {
  const tryRefresh = vi.fn(() => queue.shift() ?? Promise.resolve(false));
  const onUnauthorized = vi.fn();
  return { tryRefresh, onUnauthorized } satisfies AuthRefreshPort;
}

describe("createSingleFlightRefresh — berbagi percobaan", () => {
  it("banyak 401 bersamaan hanya memicu SATU tryRefresh", async () => {
    const d = deferred<boolean>();
    const auth = fakeAuth([d.promise]);
    const refresher = createSingleFlightRefresh({ auth });

    const calls = [refresher.run(), refresher.run(), refresher.run()];
    d.resolve(true);

    expect(await Promise.all(calls)).toEqual([true, true, true]);
    expect(auth.tryRefresh).toHaveBeenCalledTimes(1);
  });

  it("percobaan baru dimulai setelah yang sebelumnya selesai", async () => {
    const auth = fakeAuth([Promise.resolve(true), Promise.resolve(true)]);
    const refresher = createSingleFlightRefresh({ auth });

    await refresher.run();
    await refresher.run();

    expect(auth.tryRefresh).toHaveBeenCalledTimes(2);
  });
});

describe("createSingleFlightRefresh — kegagalan", () => {
  it("tryRefresh yang menolak diserap jadi false, bukan melempar", async () => {
    const auth = fakeAuth([Promise.reject(new Error("jaringan putus"))]);
    const refresher = createSingleFlightRefresh({ auth });

    await expect(refresher.run()).resolves.toBe(false);
  });

  it("kegagalan tidak meracuni percobaan berikutnya", async () => {
    const auth = fakeAuth([Promise.reject(new Error("boom")), Promise.resolve(true)]);
    const refresher = createSingleFlightRefresh({ auth });

    expect(await refresher.run()).toBe(false);
    expect(await refresher.run()).toBe(true);
  });

  it("seluruh penunggu menerima hasil gagal yang sama", async () => {
    const d = deferred<boolean>();
    const auth = fakeAuth([d.promise]);
    const refresher = createSingleFlightRefresh({ auth });

    const calls = [refresher.run(), refresher.run()];
    d.reject(new Error("refresh ditolak"));

    expect(await Promise.all(calls)).toEqual([false, false]);
    expect(auth.tryRefresh).toHaveBeenCalledTimes(1);
  });
});

describe("createSingleFlightRefresh — invarian urutan bangun", () => {
  it("penunggu yang bangun terlambat tidak memicu refresh tambahan", async () => {
    // Mengunci properti yang paling mudah rusak saat refactor: jumlah panggilan
    // `/auth/refresh` tidak boleh bergantung pada URUTAN bangunnya para penunggu.
    // Penting karena backend memakai refresh token ROTATION — refresh kedua yang
    // berjalan bersamaan membawa token yang sudah dibatalkan dan mencabut sesi user.
    //
    // Catatan jujur: implementasi lama juga LULUS skenario ini. Test ini bukan bukti
    // adanya bug yang diperbaiki, melainkan pagar agar perilakunya tetap begini.
    const first = deferred<boolean>();
    const second = deferred<boolean>();
    const auth = fakeAuth([first.promise, second.promise]);
    const refresher = createSingleFlightRefresh({ auth });

    const a = refresher.run();
    const b = refresher.run(); // menunggu percobaan yang sama dengan `a`

    first.resolve(false);
    await a; // `a` bangun lebih dulu

    const c = refresher.run(); // percobaan KEDUA dimulai
    await b; // penunggu lama baru bangun sekarang

    const dRun = refresher.run(); // harus ikut percobaan kedua, bukan memulai ketiga
    second.resolve(true);

    expect(await Promise.all([c, dRun])).toEqual([true, true]);
    expect(auth.tryRefresh).toHaveBeenCalledTimes(2);
  });
});
