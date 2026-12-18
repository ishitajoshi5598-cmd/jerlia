-- Optional admin-managed product option groups (metal colour, purity, carat),
-- product availability/dispatch settings, per-image metal tags, engraving and
-- order item option snapshots, plus configurator settings.

CREATE TYPE "ProductOptionGroupKind" AS ENUM ('METAL_COLOUR', 'PURITY', 'CARAT');

ALTER TABLE "Product"
  ADD COLUMN "madeToOrder" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "dispatchDays" INTEGER NOT NULL DEFAULT 3;

ALTER TABLE "ProductImage" ADD COLUMN "metal" "Metal";

CREATE TABLE "ProductOptionGroup" (
  "id" SERIAL NOT NULL,
  "productId" INTEGER NOT NULL,
  "kind" "ProductOptionGroupKind" NOT NULL,
  "label" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 1,

  CONSTRAINT "ProductOptionGroup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductOption" (
  "id" SERIAL NOT NULL,
  "groupId" INTEGER NOT NULL,
  "value" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "priceAdjustment" INTEGER NOT NULL DEFAULT 0,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 1,

  CONSTRAINT "ProductOption_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductOptionGroup_productId_kind_key" ON "ProductOptionGroup"("productId", "kind");
CREATE UNIQUE INDEX "ProductOptionGroup_productId_sortOrder_key" ON "ProductOptionGroup"("productId", "sortOrder");
CREATE UNIQUE INDEX "ProductOption_groupId_value_key" ON "ProductOption"("groupId", "value");
CREATE UNIQUE INDEX "ProductOption_groupId_sortOrder_key" ON "ProductOption"("groupId", "sortOrder");

ALTER TABLE "ProductOptionGroup"
  ADD CONSTRAINT "ProductOptionGroup_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductOption"
  ADD CONSTRAINT "ProductOption_groupId_fkey"
  FOREIGN KEY ("groupId") REFERENCES "ProductOptionGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OrderItem"
  ADD COLUMN "selectedOptions" JSONB,
  ADD COLUMN "engravingText" TEXT,
  ADD COLUMN "engravingPriceCents" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "StoreSettings"
  ADD COLUMN "engravingPriceCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "trustItems" JSONB,
  ADD COLUMN "returnsLineText" TEXT NOT NULL DEFAULT 'Easy returns – see our Returns policy';
