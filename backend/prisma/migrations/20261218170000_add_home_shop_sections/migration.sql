-- Add editable home page sections: Create Your Ring, Shop by Budget,
-- Journey + Promise toggle, Make It Yours engraving and Gift Guide.
ALTER TABLE "HomeSettings"
  ADD COLUMN "createRingLabel" TEXT NOT NULL DEFAULT 'CREATE YOUR RING',
  ADD COLUMN "createRingHeading" TEXT NOT NULL DEFAULT 'Three choices. One ring that''s yours.',
  ADD COLUMN "createRingCtaLabel" TEXT NOT NULL DEFAULT 'SEE YOUR RINGS',
  ADD COLUMN "budgetTiles" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "journeyPromiseEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "engravingEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "engravingLabel" TEXT NOT NULL DEFAULT 'ENGRAVING',
  ADD COLUMN "engravingHeading" TEXT NOT NULL DEFAULT 'Engrave a name, a date, a promise.',
  ADD COLUMN "engravingLine" TEXT NOT NULL DEFAULT 'A few words inside the band, finished by hand — yours alone.',
  ADD COLUMN "engravingCtaLabel" TEXT NOT NULL DEFAULT 'SHOP ENGRAVABLE RINGS',
  ADD COLUMN "giftGuideImageUrl" TEXT,
  ADD COLUMN "giftGuideLabel" TEXT NOT NULL DEFAULT 'GIFT GUIDE',
  ADD COLUMN "giftGuideHeading" TEXT NOT NULL DEFAULT 'For the moments that matter',
  ADD COLUMN "giftGuideLinks" JSONB NOT NULL DEFAULT '[]';
