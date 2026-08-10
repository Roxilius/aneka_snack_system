/** Fixtures notifikasi BASE (endpoint 🔶 belum ada di backend). */
import type { NotificationFeed } from "@anekasnack/types";
import { IDS } from "./ids";

/**
 * `unreadCount` sengaja TIDAK sama dengan jumlah item ber-`isRead: false` yang
 * kebetulan ada di sini: backend memotong daftar untuk lonceng, sedangkan badge
 * menghitung seluruh notifikasi belum dibaca. Bentuk fixture-nya mengikuti itu
 * supaya UI tidak diam-diam bergantung pada `items.filter(...).length`.
 *
 * Waktu ditulis naif-UTC (ditampilkan +7 di WIB oleh @anekasnack/format).
 */
export const mockNotificationFeed: NotificationFeed = {
  unreadCount: 3,
  items: [
    {
      id: IDS.notifStock,
      type: "LOW_STOCK",
      title: "3 produk di bawah ambang stok",
      body: "Karak Kaliang 100g tersisa 12 dari ambang 30.",
      isRead: false,
      createdAt: "2026-07-25T06:40:00",
    },
    {
      id: IDS.notifOutlet,
      type: "OUTLET_PENDING",
      title: "Outlet baru menunggu persetujuan",
      body: "Warung Bundo Kanduang didaftarkan oleh Fajri Khairan Masti.",
      isRead: false,
      createdAt: "2026-07-25T04:15:00",
    },
    {
      id: IDS.notifRefund,
      type: "REFUND_PENDING",
      title: "Refund menunggu persetujuan",
      body: "RF-0726-000012 — Rp 180.000 dari Toko Maju Jaya.",
      isRead: false,
      createdAt: "2026-07-24T09:02:00",
    },
    {
      id: IDS.notifReceivable,
      type: "OVERDUE_RECEIVABLE",
      title: "Piutang jatuh tempo",
      body: "Toko Sinar Minang melewati jatuh tempo 6 hari.",
      isRead: true,
      createdAt: "2026-07-23T01:30:00",
    },
    {
      id: IDS.notifTopup,
      type: "TOPUP_PENDING",
      title: "Permintaan top-up dari trip Rute Aceh",
      body: null,
      isRead: true,
      createdAt: "2026-07-22T23:10:00",
    },
  ],
};
