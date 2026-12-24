-- AlterEnum
ALTER TYPE "OrderEventType" ADD VALUE 'PHOTO_ADDED';
ALTER TYPE "OrderEventType" ADD VALUE 'PHOTO_REMOVED';

-- CreateTable
CREATE TABLE "OrderPhoto" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "caption" TEXT,
    "stage" "FulfillmentStatus" NOT NULL,
    "createdByAdminId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrderPhoto_orderId_createdAt_idx" ON "OrderPhoto"("orderId", "createdAt");

-- AddForeignKey
ALTER TABLE "OrderPhoto" ADD CONSTRAINT "OrderPhoto_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
