-- Order emails outbox, Indian export invoice fields, policy pages, and
-- automatic cancellation fields for expired unpaid orders.

-- Product and order-item HS code (default 7113 for jewellery).
ALTER TABLE "Product"
    ADD COLUMN "hsCode" TEXT NOT NULL DEFAULT '7113';

ALTER TABLE "OrderItem"
    ADD COLUMN "hsCode" TEXT NOT NULL DEFAULT '7113';

-- Seller details for Indian export invoices (incomplete until an admin saves them).
ALTER TABLE "StoreSettings"
    ADD COLUMN "sellerLegalName" TEXT,
    ADD COLUMN "sellerAddress" TEXT,
    ADD COLUMN "sellerGstin" TEXT,
    ADD COLUMN "sellerIec" TEXT,
    ADD COLUMN "sellerLutReference" TEXT,
    ADD COLUMN "sellerCountryOfOrigin" TEXT NOT NULL DEFAULT 'India';

-- Order shipping tracking and per-financial-year invoice numbering.
ALTER TABLE "Order"
    ADD COLUMN "expiryCancelledAt" TIMESTAMP(3),
    ADD COLUMN "trackingNumber" TEXT,
    ADD COLUMN "carrier" TEXT,
    ADD COLUMN "shippedAt" TIMESTAMP(3),
    ADD COLUMN "invoiceNumber" TEXT,
    ADD COLUMN "invoiceFinancialYear" TEXT;

CREATE UNIQUE INDEX "Order_invoiceNumber_key" ON "Order"("invoiceNumber");

-- Email delivery records: one row per order event type, retried by admins.
CREATE TYPE "OrderEmailType" AS ENUM ('ORDER_RECEIPT', 'ADMIN_PAID_ALERT', 'ORDER_SHIPPED');
CREATE TYPE "OrderEmailStatus" AS ENUM ('PENDING', 'SENDING', 'SENT', 'FAILED');

CREATE TABLE "OrderEmail" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "type" "OrderEmailType" NOT NULL,
    "status" "OrderEmailStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderEmail_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OrderEmail_orderId_type_key" ON "OrderEmail"("orderId", "type");
CREATE INDEX "OrderEmail_orderId_idx" ON "OrderEmail"("orderId");

ALTER TABLE "OrderEmail"
    ADD CONSTRAINT "OrderEmail_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Monotonic invoice sequence per Indian financial year (for example 2026-27).
CREATE TABLE "InvoiceSequence" (
    "financialYear" TEXT NOT NULL,
    "lastNumber" INTEGER NOT NULL,

    CONSTRAINT "InvoiceSequence_pkey" PRIMARY KEY ("financialYear")
);

-- Editable policy pages, seeded as clearly marked draft outlines.
CREATE TABLE "PolicyPage" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PolicyPage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PolicyPage_slug_key" ON "PolicyPage"("slug");

INSERT INTO "PolicyPage" ("slug", "title", "description", "content", "updatedAt") VALUES
(
    'shipping',
    'Shipping',
    'Draft shipping information outline for Jerlia orders.',
    $policy$[DRAFT - REVIEW WITH LAWYER]

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own policy before relying on it.

- Where Jerlia ships (currently addresses in the United States only)
- Processing and dispatch times for in-stock rings
- Shipping methods, the flat shipping fee, and delivery estimates
- Tracking details and when they are shared with customers
- What happens with lost, delayed, or damaged shipments
- Address changes, failed deliveries, and returned parcels$policy$,
    CURRENT_TIMESTAMP
),
(
    'returns',
    'Returns',
    'Draft returns and refunds outline for Jerlia orders.',
    $policy$[DRAFT - REVIEW WITH LAWYER]

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own policy before relying on it.

- Return window and eligibility (for example unworn items in original packaging)
- How a customer starts a return or exchange, and what information to include
- Who pays return shipping and how refunds are issued and timed
- Ring sizing, resizing, and exchanges
- Any non-returnable or custom items
- Statutory rights that cannot be excluded and how they interact with this policy$policy$,
    CURRENT_TIMESTAMP
),
(
    'contact',
    'Contact',
    'Draft contact information outline for Jerlia customer support.',
    $policy$[DRAFT - REVIEW WITH LAWYER]

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own details before relying on it.

- Customer support email address and expected response times
- Support hours and time zone
- What to include when contacting us about an order
- Business or legal name and postal address (to be confirmed)
- How to raise a complaint, return request, or privacy request$policy$,
    CURRENT_TIMESTAMP
),
(
    'terms',
    'Terms and Conditions',
    'Draft terms and conditions outline for using Jerlia and placing orders.',
    $policy$[DRAFT - REVIEW WITH LAWYER]

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own terms before relying on it.

- Who we are and how these terms apply to the website and orders
- Eligibility, account use, and order acceptance
- Prices in USD, shipping fees, import duties, and payment processing
- Order confirmation, shipping, and risk or title
- Cancellations, returns, and refunds
- Acceptable use, intellectual property, and product descriptions
- Limitation of liability, governing law, and dispute resolution
- Changes to these terms and how to contact us$policy$,
    CURRENT_TIMESTAMP
),
(
    'privacy',
    'Privacy Policy',
    'Draft privacy policy outline for Jerlia customers.',
    $policy$[DRAFT - REVIEW WITH LAWYER]

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own privacy policy before relying on it.

- What personal data we collect (contact, shipping, order, and payment reference data)
- How data is used to process orders, prevent fraud, and provide support
- Payment processing by Razorpay and what data is shared with them
- Service providers such as hosting and email delivery
- Data retention, security, and international transfers
- Your privacy rights and how to make a request
- Cookies and tracking technologies (if any)
- How to contact us about privacy$policy$,
    CURRENT_TIMESTAMP
);
