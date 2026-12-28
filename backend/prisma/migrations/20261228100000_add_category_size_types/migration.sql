-- CreateEnum
CREATE TYPE "SizeType" AS ENUM ('RING', 'CHAIN_LENGTH', 'NONE');

-- AlterTable: record how each category's stored variant value is presented.
ALTER TABLE "Category" ADD COLUMN "sizeType" "SizeType" NOT NULL DEFAULT 'RING';

-- AlterTable: snapshot the size type on each order line so historic orders
-- keep their original wording even if a category changes later.
ALTER TABLE "OrderItem" ADD COLUMN "sizeType" "SizeType" NOT NULL DEFAULT 'RING';
