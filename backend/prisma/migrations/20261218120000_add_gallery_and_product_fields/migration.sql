-- CreateEnum
CREATE TYPE "ProductBadge" AS ENUM ('NEW', 'BEST_SELLER', 'LIMITED');

-- AlterTable
ALTER TABLE "Product"
ADD COLUMN "onHandImageUrl" TEXT,
ADD COLUMN "badge" "ProductBadge",
ADD COLUMN "compareAtPrice" INTEGER;

-- AlterTable
ALTER TABLE "HomeSettings"
ADD COLUMN "galleryTiles" JSONB NOT NULL DEFAULT '[]';
