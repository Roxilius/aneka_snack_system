/**
 * HANYA view/form types. Entity user dipakai APA ADANYA dari `@anekasnack/types` —
 * alias milik feature untuk entity BASE hanya menambah nama tanpa menambah arti.
 */

/** Nilai form login (react-hook-form). */
export interface LoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export type LoginActionResult =
  | { ok: true; role: string }
  | { ok: false; error: string };
