-- CreateEnum
CREATE TYPE "StoneType" AS ENUM ('LAB_DIAMOND', 'NATURAL_DIAMOND', 'MOISSANITE');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "isSetting" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "settingShapes" "Shape"[] DEFAULT ARRAY[]::"Shape"[];

-- CreateTable
CREATE TABLE "StonePrice" (
    "id" SERIAL NOT NULL,
    "type" "StoneType" NOT NULL,
    "carat" TEXT NOT NULL,
    "colour" TEXT NOT NULL DEFAULT '',
    "clarity" TEXT NOT NULL DEFAULT '',
    "priceCents" INTEGER NOT NULL,

    CONSTRAINT "StonePrice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StonePrice_type_carat_colour_clarity_key" ON "StonePrice"("type", "carat", "colour", "clarity");
