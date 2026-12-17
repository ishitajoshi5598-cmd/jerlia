-- Extend payment method enum while keeping CASH_ON_DELIVERY so existing orders stay readable.
ALTER TYPE "PaymentMethod" ADD VALUE 'RAZORPAY';

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('AWAITING_PAYMENT', 'PAID', 'PAYMENT_FAILED');

-- CreateEnum
CREATE TYPE "RefundDecision" AS ENUM ('REFUND', 'NO_REFUND');

-- AlterTable: new columns are nullable so existing (legacy COD) orders remain intact.
ALTER TABLE "Order"
    ADD COLUMN "paymentStatus" "PaymentStatus",
    ADD COLUMN "razorpayOrderId" TEXT,
    ADD COLUMN "razorpayPaymentId" TEXT,
    ADD COLUMN "paidAt" TIMESTAMP(3),
    ADD COLUMN "stockReleaseAt" TIMESTAMP(3),
    ADD COLUMN "stockReleasedAt" TIMESTAMP(3),
    ADD COLUMN "importDutyCents" INTEGER,
    ADD COLUMN "importDutyRateBps" INTEGER,
    ADD COLUMN "refundDecision" "RefundDecision",
    ADD COLUMN "refundNote" TEXT,
    ADD COLUMN "refundDecidedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Order_razorpayOrderId_key" ON "Order"("razorpayOrderId");
CREATE INDEX "Order_paymentStatus_idx" ON "Order"("paymentStatus");
CREATE INDEX "Order_stockReleaseAt_idx" ON "Order"("stockReleaseAt");

-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "shippingFeeCents" INTEGER NOT NULL DEFAULT 0,
    "importDutyRateBps" INTEGER NOT NULL DEFAULT 0,
    "configured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentWebhookEvent" (
    "id" SERIAL NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentWebhookEvent_eventId_key" ON "PaymentWebhookEvent"("eventId");

-- Seed the singleton settings row at zero rates, explicitly unconfigured.
INSERT INTO "StoreSettings" ("id", "shippingFeeCents", "importDutyRateBps", "configured")
VALUES (1, 0, 0, false)
ON CONFLICT ("id") DO NOTHING;
