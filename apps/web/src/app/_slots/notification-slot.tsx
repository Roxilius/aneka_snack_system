import { PERMISSIONS } from "@anekasnack/constants";
import { getSessionUser } from "@/features/auth";
import { NotificationBell, getNotificationFeedView } from "@/features/notifications";
import { hasPermission } from "@/shared/lib/rbac";

/**
 * Rakitan lonceng untuk `PageHeader`. Ada di lapisan app (folder `_slots` berawalan
 * garis bawah ⇒ bukan rute) karena inilah SATU-SATUNYA lapisan yang boleh menggabungkan
 * dua fitur: gating datang dari `features/auth`, datanya dari `features/notifications`.
 *
 * Mengembalikan `null` bila user tak punya `notification:read` — menyembunyikan tombol
 * saja, penegakan sebenarnya tetap di server saat endpoint dipanggil.
 */
export async function NotificationSlot() {
  const user = await getSessionUser();
  if (!user || !hasPermission(user, PERMISSIONS.NOTIFICATION_READ)) return null;

  const feed = await getNotificationFeedView();
  return <NotificationBell feed={feed.ok ? feed.data : null} />;
}
