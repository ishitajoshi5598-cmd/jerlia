-- One-time cleanup for orders that expired before automatic cancellation
-- existed: their stock was already released (stockReleasedAt is set) but the
-- order stayed PENDING. Cancel them now without touching stock, because it was
-- already returned to inventory when stockReleasedAt was recorded.
UPDATE "Order"
SET
    "status" = 'CANCELLED',
    "paymentStatus" = 'PAYMENT_FAILED',
    "expiryCancelledAt" = "stockReleasedAt",
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "stockReleasedAt" IS NOT NULL
  AND "expiryCancelledAt" IS NULL
  AND "status" = 'PENDING'
  AND "paymentStatus" IN ('AWAITING_PAYMENT', 'PAYMENT_FAILED');
