-- Optional facts for the product page. Empty ones are not shown.
ALTER TABLE "Product" ADD COLUMN "sideStones" TEXT;
ALTER TABLE "Product" ADD COLUMN "bandWidthMm" DECIMAL(4,2);
ALTER TABLE "Product" ADD COLUMN "settingHeightMm" DECIMAL(4,2);
-- A weight nobody has measured is better left empty than guessed.
ALTER TABLE "Product" ALTER COLUMN "weightGrams" DROP NOT NULL;
