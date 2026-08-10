-- =====================================================================
-- V013__initial_notification_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Skema `notification` — Notifikasi in-app.
-- =====================================================================

-- 3.11.C notifications — notifikasi in-app per user, polled by FE
CREATE TABLE notification.notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    type            VARCHAR(50) NOT NULL
                    CHECK (type IN ('OUTLET_PENDING', 'REFUND_PENDING', 'LOW_STOCK',
                                    'TRIP_SYNC_ERROR', 'OVERDUE_RECEIVABLE', 'TOPUP_PENDING', 'GENERIC')),
    title           VARCHAR(200) NOT NULL,
    body            VARCHAR(500),
    link            VARCHAR(500),                           -- target path/URL untuk navigasi click
    metadata        JSONB,                                  -- extra data (entity_id, dll)
    read_at         TIMESTAMP,                              -- NULL = unread
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_recipient_unread ON notification.notifications(recipient_user_id, read_at, created_at DESC)
    WHERE read_at IS NULL;
CREATE INDEX idx_notifications_recipient_all ON notification.notifications(recipient_user_id, created_at DESC);
