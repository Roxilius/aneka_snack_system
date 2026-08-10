/**
 * Registry reset store — tiap Zustand store per-domain mendaftarkan fungsi reset-nya;
 * `resetAllStores()` dipanggil saat logout untuk membersihkan state efemeral.
 */
type ResetFn = () => void;
const registry = new Set<ResetFn>();

export function registerReset(fn: ResetFn): void {
  registry.add(fn);
}

export function resetAllStores(): void {
  for (const fn of registry) fn();
}
