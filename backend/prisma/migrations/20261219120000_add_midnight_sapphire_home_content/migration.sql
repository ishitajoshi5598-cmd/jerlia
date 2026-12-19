-- Midnight Sapphire home content fields.
ALTER TABLE "HomeSettings"
ADD COLUMN "announcementMessages" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "heroSlides" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "trustItems" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "signatureProductId" INTEGER,
ADD COLUMN "signatureImageUrl" TEXT,
ADD COLUMN "signatureLabel" TEXT NOT NULL DEFAULT 'THE SIGNATURE',
ADD COLUMN "signatureStory" TEXT NOT NULL DEFAULT 'A considered setting, a stone with depth, and a band shaped to be worn every day.',
ADD COLUMN "signatureCtaLabel" TEXT NOT NULL DEFAULT 'Discover the ring',
ADD COLUMN "productTabs" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "momentsMosaic" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "jerliaWay" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "faqs" JSONB NOT NULL DEFAULT '[]';
