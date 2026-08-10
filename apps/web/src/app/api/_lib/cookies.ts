import { SESSION_COOKIE_NAME } from "@/features/auth/api/constants";

/** Baca value cookie sesi dari header Cookie request (diteruskan BFF server-client). */
export function readSessionId(req: Request): string | null {
  const raw = req.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE_NAME || name === `__Host-${SESSION_COOKIE_NAME}`) {
      return rest.join("=");
    }
  }
  return null;
}
