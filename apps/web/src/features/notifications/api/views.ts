import "server-only";
import { cache } from "react";
import type { NotificationFeed } from "@anekasnack/types";
import { notificationFeedSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";

/**
 * Feed lonceng (SSR). LAYER PERMANEN. Endpoint 🔶 — mode mock dilayani
 * `app/api/notifications`; saat `API_BASE_URL` diisi → Spring Boot.
 *
 * Dibungkus React `cache` (pola `getSessionUser`): lonceng dirender di header setiap
 * halaman, dan tanpa ini satu render bisa memicu beberapa permintaan yang sama.
 */
export const getNotificationFeedView = cache(async (): Promise<ApiResult<NotificationFeed>> => {
  return serverApiGet<NotificationFeed>("/api/notifications", notificationFeedSchema);
});
