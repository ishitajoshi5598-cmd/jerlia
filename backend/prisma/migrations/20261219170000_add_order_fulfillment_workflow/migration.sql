-- Order fulfilment workflow: server-side status machine, immutable event log,
-- refunds ledger and outbox email types.

CREATE TYPE "FulfillmentStatus" AS ENUM (
  'PLACED',
  'ACCEPTED',
  'IN_PRODUCTION',
  'QUALITY_CHECK',
  'READY_TO_SHIP',
  'SHIPPED',
  'DELIVERED',
  'ON_HOLD',
  'CANCELLED',
  'RETURN_REQUESTED',
  'RETURNED',
  'REFUNDED'
);

CREATE TYPE "OrderEventType" AS ENUM (
  'STATUS_CHANGE',
  'NOTE',
  'TRACKING_UPDATED',
  'REFUND_RECORDED',
  'EMAIL_SENT',
  'EMAIL_FAILED',
  'PAYMENT_VERIFIED',
  'AUTO_CANCELLED'
);

CREATE TYPE "OrderEventActorType" AS ENUM ('ADMIN', 'SYSTEM', 'WEBHOOK');

ALTER TYPE "OrderEmailType" ADD VALUE IF NOT EXISTS 'ORDER_ACCEPTED';
ALTER TYPE "OrderEmailType" ADD VALUE IF NOT EXISTS 'ORDER_DELIVERED';
ALTER TYPE "OrderEmailType" ADD VALUE IF NOT EXISTS 'ORDER_CANCELLED';
ALTER TYPE "OrderEmailType" ADD VALUE IF NOT EXISTS 'REFUND_RECORDED';

ALTER TABLE "Order"
  ADD COLUMN "fulfillmentStatus" "FulfillmentStatus",
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "dispatchDays" INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN "preHoldStatus" "FulfillmentStatus",
  ADD COLUMN "trackingUrl" TEXT,
  ADD COLUMN "expectedDeliveryDate" TIMESTAMP(3),
  ADD COLUMN "cancellationReason" TEXT;

CREATE INDEX "Order_fulfillmentStatus_idx" ON "Order"("fulfillmentStatus");

CREATE TABLE "OrderRefund" (
  "id" SERIAL NOT NULL,
  "orderId" INTEGER NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "providerReference" TEXT NOT NULL,
  "note" TEXT NOT NULL,
  "createdByAdminId" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "OrderRefund_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderEvent" (
  "id" SERIAL NOT NULL,
  "orderId" INTEGER NOT NULL,
  "type" "OrderEventType" NOT NULL,
  "fromStatus" "FulfillmentStatus",
  "toStatus" "FulfillmentStatus",
  "actorType" "OrderEventActorType" NOT NULL,
  "actorAdminId" INTEGER,
  "internalNote" TEXT,
  "customerNote" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "OrderEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderRefund_orderId_idx" ON "OrderRefund"("orderId");
CREATE UNIQUE INDEX "OrderRefund_orderId_providerReference_key" ON "OrderRefund"("orderId", "providerReference");
CREATE INDEX "OrderEvent_orderId_createdAt_idx" ON "OrderEvent"("orderId", "createdAt");
CREATE INDEX "OrderEvent_type_idx" ON "OrderEvent"("type");

ALTER TABLE "OrderRefund"
  ADD CONSTRAINT "OrderRefund_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OrderEvent"
  ADD CONSTRAINT "OrderEvent_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Outbox uniqueness is now per order + email type + triggering event. Legacy
-- payment emails queued without an event id keep a partial unique guarantee.
ALTER TABLE "OrderEmail" ADD COLUMN "orderEventId" INTEGER;
DROP INDEX "OrderEmail_orderId_type_key";
CREATE UNIQUE INDEX "OrderEmail_orderId_type_orderEventId_key"
  ON "OrderEmail"("orderId", "type", "orderEventId");
CREATE UNIQUE INDEX "OrderEmail_legacy_orderId_type_key"
  ON "OrderEmail"("orderId", "type")
  WHERE "orderEventId" IS NULL;

-- Keep the order's dispatch SLA snapshotted from the products it contains.
UPDATE "Order" o
SET "dispatchDays" = GREATEST(
  1,
  COALESCE(
    (
      SELECT MAX(p."dispatchDays")
      FROM "OrderItem" oi
      JOIN "Product" p ON p."id" = oi."productId"
      WHERE oi."orderId" = o."id"
    ),
    o."dispatchDays"
  )
)
WHERE EXISTS (SELECT 1 FROM "OrderItem" oi WHERE oi."orderId" = o."id");

-- Backfill fulfilment state for orders that were already paid under the legacy
-- status model. Unpaid/expired orders never enter the fulfilment workflow.
UPDATE "Order"
SET "fulfillmentStatus" = CASE "status"
  WHEN 'PENDING' THEN 'PLACED'::"FulfillmentStatus"
  WHEN 'CONFIRMED' THEN 'ACCEPTED'::"FulfillmentStatus"
  WHEN 'SHIPPED' THEN 'SHIPPED'::"FulfillmentStatus"
  WHEN 'DELIVERED' THEN 'DELIVERED'::"FulfillmentStatus"
  WHEN 'CANCELLED' THEN 'CANCELLED'::"FulfillmentStatus"
END
WHERE "paymentStatus" = 'PAID' AND "fulfillmentStatus" IS NULL;

-- Idempotent event backfill. Each INSERT checks that the equivalent event does
-- not already exist for the order before writing it.
INSERT INTO "OrderEvent" (
  "orderId", "type", "fromStatus", "toStatus", "actorType", "internalNote", "customerNote", "metadata", "createdAt"
)
SELECT
  o."id",
  'PAYMENT_VERIFIED'::"OrderEventType",
  NULL,
  'PLACED'::"FulfillmentStatus",
  'SYSTEM'::"OrderEventActorType",
  NULL,
  NULL,
  '{}'::jsonb,
  COALESCE(o."paidAt", o."createdAt")
FROM "Order" o
WHERE o."paymentStatus" = 'PAID'
  AND NOT EXISTS (
    SELECT 1 FROM "OrderEvent" e
    WHERE e."orderId" = o."id" AND e."type" = 'PAYMENT_VERIFIED'::"OrderEventType"
  );

INSERT INTO "OrderEvent" (
  "orderId", "type", "fromStatus", "toStatus", "actorType", "metadata", "createdAt"
)
SELECT
  o."id",
  'STATUS_CHANGE'::"OrderEventType",
  'PLACED'::"FulfillmentStatus",
  'ACCEPTED'::"FulfillmentStatus",
  'SYSTEM'::"OrderEventActorType",
  '{}'::jsonb,
  COALESCE(o."paidAt", o."createdAt")
FROM "Order" o
WHERE o."status" = 'CONFIRMED'
  AND NOT EXISTS (
    SELECT 1 FROM "OrderEvent" e
    WHERE e."orderId" = o."id"
      AND e."type" = 'STATUS_CHANGE'::"OrderEventType"
      AND e."toStatus" = 'ACCEPTED'::"FulfillmentStatus"
  );

INSERT INTO "OrderEvent" (
  "orderId", "type", "fromStatus", "toStatus", "actorType", "metadata", "createdAt"
)
SELECT
  o."id",
  'STATUS_CHANGE'::"OrderEventType",
  'ACCEPTED'::"FulfillmentStatus",
  'SHIPPED'::"FulfillmentStatus",
  'SYSTEM'::"OrderEventActorType",
  '{}'::jsonb,
  COALESCE(o."shippedAt", o."paidAt", o."createdAt")
FROM "Order" o
WHERE o."status" IN ('SHIPPED', 'DELIVERED')
  AND NOT EXISTS (
    SELECT 1 FROM "OrderEvent" e
    WHERE e."orderId" = o."id"
      AND e."type" = 'STATUS_CHANGE'::"OrderEventType"
      AND e."toStatus" = 'SHIPPED'::"FulfillmentStatus"
  );

INSERT INTO "OrderEvent" (
  "orderId", "type", "fromStatus", "toStatus", "actorType", "metadata", "createdAt"
)
SELECT
  o."id",
  'STATUS_CHANGE'::"OrderEventType",
  'SHIPPED'::"FulfillmentStatus",
  'DELIVERED'::"FulfillmentStatus",
  'SYSTEM'::"OrderEventActorType",
  '{}'::jsonb,
  COALESCE(o."updatedAt", o."createdAt")
FROM "Order" o
WHERE o."status" = 'DELIVERED'
  AND NOT EXISTS (
    SELECT 1 FROM "OrderEvent" e
    WHERE e."orderId" = o."id"
      AND e."type" = 'STATUS_CHANGE'::"OrderEventType"
      AND e."toStatus" = 'DELIVERED'::"FulfillmentStatus"
  );

INSERT INTO "OrderEvent" (
  "orderId", "type", "fromStatus", "toStatus", "actorType", "metadata", "createdAt"
)
SELECT
  o."id",
  CASE
    WHEN o."paymentStatus" = 'PAID' THEN 'STATUS_CHANGE'::"OrderEventType"
    ELSE 'AUTO_CANCELLED'::"OrderEventType"
  END,
  CASE WHEN o."paymentStatus" = 'PAID' THEN 'PLACED'::"FulfillmentStatus" ELSE NULL END,
  'CANCELLED'::"FulfillmentStatus",
  'SYSTEM'::"OrderEventActorType",
  '{}'::jsonb,
  COALESCE(o."expiryCancelledAt", o."updatedAt", o."createdAt")
FROM "Order" o
WHERE o."status" = 'CANCELLED'
  AND NOT EXISTS (
    SELECT 1 FROM "OrderEvent" e
    WHERE e."orderId" = o."id"
      AND (
        (o."paymentStatus" = 'PAID' AND e."type" = 'STATUS_CHANGE'::"OrderEventType" AND e."toStatus" = 'CANCELLED'::"FulfillmentStatus")
        OR
        (o."paymentStatus" IS DISTINCT FROM 'PAID' AND e."type" = 'AUTO_CANCELLED'::"OrderEventType")
      )
  );

-- Append-only guarantee enforced by the database: no UPDATE or DELETE may
-- modify order history, even if application code is bypassed.
CREATE OR REPLACE FUNCTION prevent_order_event_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'OrderEvent is append-only: % is not allowed', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "OrderEvent_append_only"
BEFORE UPDATE OR DELETE ON "OrderEvent"
FOR EACH ROW EXECUTE FUNCTION prevent_order_event_mutation();
