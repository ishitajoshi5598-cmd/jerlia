-- Add editable ring-page content (stored as JSON with defaults applied in code)
ALTER TABLE "StoreSettings" ADD COLUMN "ringPageSections" JSONB;

-- Optional ordered "Pairs well with" product selection
CREATE TABLE "ProductPairing" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "pairedProductId" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "ProductPairing_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductPairing_productId_pairedProductId_key" ON "ProductPairing"("productId", "pairedProductId");
CREATE UNIQUE INDEX "ProductPairing_productId_sortOrder_key" ON "ProductPairing"("productId", "sortOrder");
CREATE INDEX "ProductPairing_pairedProductId_idx" ON "ProductPairing"("pairedProductId");

ALTER TABLE "ProductPairing" ADD CONSTRAINT "ProductPairing_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductPairing" ADD CONSTRAINT "ProductPairing_pairedProductId_fkey" FOREIGN KEY ("pairedProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
