-- Anonymous visit counting: only the day, the path and a daily-rotating hash
-- of IP + user agent are stored. No IP, user agent or cookies.
CREATE TABLE "StoreVisit" (
    "id" SERIAL NOT NULL,
    "day" DATE NOT NULL,
    "path" TEXT NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreVisit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StoreVisit_day_visitorHash_idx" ON "StoreVisit"("day", "visitorHash");
CREATE INDEX "StoreVisit_createdAt_idx" ON "StoreVisit"("createdAt");
