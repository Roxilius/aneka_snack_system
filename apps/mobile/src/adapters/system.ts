import { uuid } from "@anekasnack/calc";
import type { ClockPort, IdPort } from "@/src/core/ports";

/**
 * Adapter untuk sumber non-deterministik. Kecil, tapi inilah yang membuat
 * usecase bisa diuji: test menyuntik jam beku dan id berurutan.
 */

export const systemClock: ClockPort = {
  now: () => new Date(),
};

export const cryptoId: IdPort = {
  uuid,
};
