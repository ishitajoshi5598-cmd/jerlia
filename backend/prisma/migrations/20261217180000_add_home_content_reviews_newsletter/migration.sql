-- CreateTable
CREATE TABLE "HomeSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "announcementEnabled" BOOLEAN NOT NULL,
    "announcementText" TEXT NOT NULL,
    "announcementLinkLabel" TEXT,
    "announcementLinkUrl" TEXT,
    "heroImageUrl" TEXT,
    "heroVideoUrl" TEXT,
    "heroPosterUrl" TEXT,
    "heroLabel" TEXT NOT NULL,
    "heroHeadline" TEXT NOT NULL,
    "heroLine" TEXT NOT NULL,
    "heroPrimaryCtaLabel" TEXT NOT NULL,
    "heroSecondaryCtaLabel" TEXT NOT NULL,
    "statementLead" TEXT NOT NULL,
    "statementItalic" TEXT NOT NULL,
    "statementBody" TEXT NOT NULL,
    "styleTiles" JSONB NOT NULL,
    "craftImageUrl" TEXT,
    "craftLabel" TEXT NOT NULL,
    "craftHeadline" TEXT NOT NULL,
    "craftParagraphOne" TEXT NOT NULL,
    "craftParagraphTwo" TEXT NOT NULL,
    "craftCtaLabel" TEXT NOT NULL,
    "valuesImageUrl" TEXT,
    "valuesHeadline" TEXT NOT NULL,
    "valuesItemOne" TEXT NOT NULL,
    "valuesItemTwo" TEXT NOT NULL,
    "valuesItemThree" TEXT NOT NULL,
    "aboutTitle" TEXT NOT NULL,
    "aboutDraft" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomeSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT,
    "rating" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsletterSubscriber" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "consentText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsletterSubscriber_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Review_approved_createdAt_idx" ON "Review"("approved", "createdAt");

-- CreateIndex
CREATE INDEX "NewsletterSubscriber_createdAt_idx" ON "NewsletterSubscriber"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "NewsletterSubscriber_email_key" ON "NewsletterSubscriber"("email");
