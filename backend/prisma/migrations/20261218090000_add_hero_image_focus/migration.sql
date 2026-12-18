-- Add the two hero image focus axes. Existing installations keep the current
-- centred framing; the SQL defaults are dropped after the backfill so the
-- application defaults in homeSettings.ts own the values.
ALTER TABLE "HomeSettings"
  ADD COLUMN "heroImageFocusX" TEXT NOT NULL DEFAULT 'center',
  ADD COLUMN "heroImageFocusY" TEXT NOT NULL DEFAULT 'center';

ALTER TABLE "HomeSettings"
  ALTER COLUMN "heroImageFocusX" DROP DEFAULT,
  ALTER COLUMN "heroImageFocusY" DROP DEFAULT;
