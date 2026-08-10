import { apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { readSessionId } from "@/app/api/_lib/cookies";
import { mockNotificationFeed } from "@anekasnack/mock";

// KLASTER MOCK. Meniru GET /notifications (endpoint 🔶 belum ada di backend).
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  return apiSuccess(mockNotificationFeed, req);
}
